<?php

namespace Tests\Feature;

use App\Models\Job;
use App\Models\Skill;
use App\Services\Matching\SkillExtractor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MatchingApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
    }

    public function test_uploading_a_cv_scores_every_job(): void
    {
        $best = $this->job(['Laravel', 'PHP'], ['city' => 'Rabat']);
        $weak = $this->job(['Java', 'PHP'], ['city' => 'Fès', 'contract_type' => 'freelance', 'experience_level' => 'senior']);
        $this->job(['Laravel'], ['status' => 'closed']);

        // Before any CV: no scores, and a clear message instead of an invented one.
        $this->getJson("/api/v1/jobs/{$best->id}")->assertJsonPath('data.match_score', null);
        $this->postJson("/api/v1/ai/match/{$best->id}")->assertUnprocessable()->assertJsonPath('message', 'Upload your CV first, on the CV matching page.');

        $cv = $this->post('/api/v1/ai/cv/upload', ['cv' => $this->pdf('Developpeur Laravel, PHP et JavaScript')])
            ->assertCreated()->assertJsonPath('data.analyzed', false)->assertJsonMissingPath('data.file_path')->json('data.id');
        $this->assertCount(1, Storage::disk('local')->allFiles('cvs'));

        $this->postJson("/api/v1/ai/cv/{$cv}/analyze")
            ->assertOk()->assertJsonPath('data.analyzed', true)->assertJsonPath('data.skills', ['Laravel', 'PHP']); // not Java

        // 0.50*100 + 0.20*100 + 0.15*100 + 0.15*90 = 98.5, and 0.50*50 + 0.20*35 + 0.15*40 + 0.15*50 = 45.5
        $this->getJson('/api/v1/ai/matches')
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.score', 99)
            ->assertJsonPath('data.0.job.match_score', 99)
            ->assertJsonPath('data.1.score', 46)
            ->assertJsonPath('data.1.breakdown', ['skills' => 50, 'experience' => 35, 'contract' => 40, 'location' => 50])
            ->assertJsonPath('data.1.missing_skills', ['Java']);

        $this->getJson('/api/v1/ai/recommendations')->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $best->id);
        $this->getJson('/api/v1/jobs/featured?limit=1')->assertJsonPath('data.0.id', $best->id);
        $this->getJson('/api/v1/jobs?sort=match_score&direction=asc')->assertJsonPath('data.0.id', $weak->id);
        $this->postJson("/api/v1/ai/match/{$weak->id}", [], ['Accept-Language' => 'fr'])
            ->assertOk()->assertJsonPath('data.explanation', 'Votre CV couvre : PHP. Il manque : Java. Expérience : 35/100, lieu : 50/100.');
        $this->assertDatabaseCount('job_matches', 2); // recalculating replaces the score
    }

    public function test_a_new_cv_replaces_the_previous_one(): void
    {
        $this->job(['PHP']);
        $first = $this->upload('PHP');
        $this->postJson("/api/v1/ai/cv/{$first}/analyze")->assertOk();
        $second = $this->upload('Java');

        $this->getJson('/api/v1/ai/cv')->assertJsonPath('data.0.id', $second)->assertJsonPath('data.0.is_active', true)->assertJsonPath('data.1.is_active', false);
        $this->postJson('/api/v1/ai/match/'.Job::query()->value('id'))->assertUnprocessable(); // not analysed yet
    }

    public function test_files_that_are_not_readable_cvs_are_refused(): void
    {
        $upload = fn (UploadedFile $f) => $this->post('/api/v1/ai/cv/upload', ['cv' => $f], ['Accept' => 'application/json']);

        // A real file: Laravel's fake files take their type from the name instead of the content.
        $path = tempnam(sys_get_temp_dir(), 'cv');
        file_put_contents($path, '<?php echo 1;');
        $upload(new UploadedFile($path, 'cv.pdf', 'application/pdf', null, true))->assertJsonPath('errors.cv.0', 'The CV must be a PDF file.');
        $upload(UploadedFile::fake()->create('cv.pdf', 6000, 'application/pdf'))->assertJsonPath('errors.cv.0', 'The CV must be 5 MB or smaller.');
        $this->postJson('/api/v1/ai/cv/upload')->assertJsonPath('errors.cv.0', 'Choose a PDF file to upload.');
        $this->assertDatabaseCount('cvs', 0);

        $this->postJson("/api/v1/ai/cv/{$this->upload('')}/analyze")->assertUnprocessable()->assertJsonValidationErrors('cv'); // e.g. a scan
        $broken = $upload(UploadedFile::fake()->createWithContent('cv.pdf', "%PDF-1.4\nbroken"))->assertCreated()->json('data.id');
        $this->postJson("/api/v1/ai/cv/{$broken}/analyze")->assertUnprocessable()->assertJsonValidationErrors('cv');
    }

    public function test_skills_are_found_as_whole_words_in_french_or_english(): void
    {
        foreach (['Java', 'JavaScript', 'SQL', 'MySQL', 'C', 'C#', 'C++', 'REST APIs', 'Node.js', 'Go', '.NET', 'Networking'] as $name) {
            Skill::factory()->create(['name' => $name]);
        }
        $find = fn (string $text) => app(SkillExtractor::class)->fromText($text)->pluck('name')->sort()->values()->all();

        $this->assertSame(['JavaScript', 'MySQL'], $find('JavaScript, MySQL'));
        $this->assertSame(['C#', 'C++'], $find('C#, C++.'));
        $this->assertSame(['Networking', 'Node.js', 'REST APIs'], $find("Création d'API REST avec NodeJS, administration RÉSEAUX"));
        $this->assertSame(['.NET', 'Java'], $find('Java. ASP.NET'));
        $this->assertSame([], $find('Google, going, script'));
    }

    private function job(array $skills, array $fields = []): Job
    {
        $job = Job::factory()->create($fields);
        $job->skills()->attach(array_map(
            fn (string $name) => (Skill::query()->firstWhere('name', $name) ?? Skill::factory()->create(['name' => $name]))->id,
            $skills,
        ));

        return $job;
    }

    private function upload(string $text): int
    {
        return $this->post('/api/v1/ai/cv/upload', ['cv' => $this->pdf($text)])->assertCreated()->json('data.id');
    }

    /** A minimal but valid one-page PDF. */
    private function pdf(string $text): UploadedFile
    {
        $stream = "BT /F1 12 Tf 72 720 Td ({$text}) Tj ET";
        $objects = [
            '<< /Type /Catalog /Pages 2 0 R >>',
            '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
            '<< /Length '.strlen($stream)." >>\nstream\n{$stream}\nendstream",
            '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
        ];
        $pdf = "%PDF-1.4\n";
        $xref = "0000000000 65535 f \n";
        foreach ($objects as $i => $object) {
            $xref .= sprintf("%010d 00000 n \n", strlen($pdf));
            $pdf .= ($i + 1)." 0 obj\n{$object}\nendobj\n";
        }
        $start = strlen($pdf);

        return UploadedFile::fake()->createWithContent('cv.pdf', "{$pdf}xref\n0 6\n{$xref}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{$start}\n%%EOF");
    }
}
