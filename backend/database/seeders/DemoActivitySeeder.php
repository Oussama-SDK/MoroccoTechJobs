<?php

namespace Database\Seeders;

use App\Models\CollectionRun;
use App\Models\Job;
use App\Models\Skill;
use App\Models\Source;
use App\Models\User;
use App\Services\Matching\MatchingService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Fictional activity on top of DemoJobsSeeder: applications, an analysed CV with its match scores,
 * notifications, saved searches and collection history. Like the jobs, none of it is real: no site
 * has been collected.
 *
 * To add it to a database that already has the demo jobs: php artisan db:seed --class=DemoActivitySeeder
 * It does nothing if the user already has applications, CVs or saved searches.
 */
class DemoActivitySeeder extends Seeder
{
    private const CV_SKILLS = ['PHP', 'Laravel', 'Angular', 'TypeScript', 'PostgreSQL', 'Docker', 'Git', 'REST APIs', 'MySQL'];

    public function run(MatchingService $matching): void
    {
        $user = User::query()->oldest('id')->firstOrFail();
        if ($user->applications()->exists() || $user->cvs()->exists() || $user->searchProfiles()->exists()) {
            $this->command?->warn('The user already has activity: nothing was added.');

            return;
        }

        DB::transaction(function () use ($user, $matching) {
            $this->applications($user);

            $cv = $user->cvs()->create(['original_filename' => 'CV_Demo_User_2026.pdf', 'analyzed_at' => now()->subDays(6)]);
            $cv->forceFill(['created_at' => now()->subDays(6)])->save();
            $cv->skills()->sync(Skill::query()->whereIn('name', self::CV_SKILLS)->pluck('id'));
            $matching->matchAll($user, $cv);

            $user->searchProfiles()->createMany([
                ['name' => 'Laravel in Rabat or Casablanca', 'keywords' => ['Laravel', 'PHP'], 'locations' => ['Rabat', 'Casablanca'], 'categories' => ['Backend', 'Full stack'], 'experience_levels' => ['junior', 'mid'], 'source_ids' => [1, 2]],
                ['name' => 'Remote Angular', 'keywords' => ['Angular'], 'categories' => ['Frontend'], 'experience_levels' => ['junior', 'mid'], 'is_active' => false],
            ]);

            $this->collectionRuns();
            $this->notifications($user);
        });
    }

    private function applications(User $user): void
    {
        // job id, status, applied N days ago, notes
        $plan = [
            [3, 'SAVED', null, null],
            [8, 'APPLIED', 4, 'Applied through ReKrute with the updated CV.'],
            [15, 'SCREENING', 9, 'HR call scheduled; ask about remote days.'],
            [21, 'INTERVIEW', 12, 'Technical interview with the lead developer.'],
            [30, 'TECHNICAL_TEST', 7, 'Take-home Laravel API test, 48 h.'],
            [41, 'REJECTED', 20, 'Position filled internally.'],
            [12, 'APPLIED', 2, null],
        ];
        $existing = Job::query()->pluck('id')->flip();

        foreach ($plan as [$jobId, $status, $days, $notes]) {
            if (! $existing->has($jobId)) {
                continue;
            }
            $user->applications()->create([
                'job_id' => $jobId,
                'status' => $status,
                'applied_at' => $days === null ? null : now()->subDays($days),
                'interview_date' => $status === 'INTERVIEW' ? now()->addDays(3)->setTime(10, 0) : null,
                'notes' => $notes,
            ])->forceFill([
                'created_at' => now()->subDays(($days ?? 1) + 1),
                'updated_at' => now()->subDays(max(0, ($days ?? 1) - 1)),
            ])->saveQuietly();
        }
    }

    private function collectionRuns(): void
    {
        $sources = Source::query()->where('is_enabled', true)->where('connector_type', '!=', 'EXTERNAL')->orderBy('id')->get();

        for ($day = 6; $day >= 0; $day--) {
            foreach ($sources as $source) {
                $failed = $source->name === 'ANAPEC' && $day === 1;
                $found = $failed ? 0 : 4 + ($source->id * 7 + $day * 5) % 24; // varied, but the same every time
                $created = $failed ? 0 : ($source->id * 3 + $day) % min(8, $found);
                $started = now()->subDays($day)->subMinutes(60 + $source->id * 20);

                CollectionRun::query()->create([
                    'source_id' => $source->id,
                    'started_at' => $started,
                    'finished_at' => $started->copy()->addMinutes(2),
                    'status' => $failed ? 'failed' : 'success',
                    'jobs_found' => $found,
                    'jobs_created' => $created,
                    'duplicates_found' => intdiv($found - $created, 2),
                    'error_message' => $failed ? 'HTTP 503 from source; will retry at the next scheduled run.' : null,
                ]);
                $source->update(['last_collected_at' => $started]); // ends on the most recent run
            }
        }
    }

    private function notifications(User $user): void
    {
        $best = $user->jobMatches()->with('job.company')->orderByDesc('score')->orderBy('job_id')->limit(2)->get();
        foreach ($best as $i => $match) {
            $user->appNotifications()->create([
                'job_id' => $match->job_id,
                'type' => 'new_match',
                'data' => ['score' => $match->score, 'title' => $match->job->title, 'company' => $match->job->company?->name, 'city' => $match->job->city],
                'created_at' => now()->subHours(1 + $i * 4),
            ]);
        }

        $user->appNotifications()->create([
            'type' => 'daily_summary',
            'data' => ['count' => 14, 'matching' => 5, 'search' => 'Laravel in Rabat or Casablanca'],
            'created_at' => now()->subHours(8),
        ]);
        $user->appNotifications()->create([
            'type' => 'collection_failed',
            'data' => ['source' => 'ANAPEC', 'code' => 503],
            'read_at' => now()->subDay(),
            'created_at' => now()->subHours(26),
        ]);
        if ($interview = $user->applications()->where('status', 'INTERVIEW')->first()) {
            $user->appNotifications()->create([
                'job_id' => $interview->job_id,
                'type' => 'application_reminder',
                'data' => ['days' => 3],
                'read_at' => now()->subDay(),
                'created_at' => now()->subHours(30),
            ]);
        }
    }
}
