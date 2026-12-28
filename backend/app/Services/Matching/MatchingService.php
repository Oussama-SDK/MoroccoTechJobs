<?php

namespace App\Services\Matching;

use App\Models\Cv;
use App\Models\Job;
use App\Models\JobMatch;
use App\Models\User;
use App\Services\Jobs\JobSearchService;
use Illuminate\Support\Facades\DB;

/** Scores jobs against a CV with the blueprint's formula (§12). Same input, same score: it can be explained. */
class MatchingService
{
    public const VERSION = 'deterministic-v1';

    public function __construct(
        private readonly CvReader $reader,
        private readonly SkillExtractor $extractor,
    ) {}

    /** Reads the skills in the CV, then scores every listed job against them. */
    public function analyze(User $user, Cv $cv): Cv
    {
        $skills = $this->extractor->fromText($this->reader->text($cv));

        DB::transaction(function () use ($user, $cv, $skills) {
            $cv->skills()->sync($skills->modelKeys());
            $cv->update(['analyzed_at' => now()]);
            if ($cv->is_active) {
                $this->matchAll($user, $cv);
            }
        });

        return $cv->load('skills');
    }

    public function matchAll(User $user, Cv $cv): void
    {
        $user->jobMatches()->delete(); // scores from an older CV would be misleading
        $cv->load('skills');

        Job::query()
            ->whereNotIn('status', JobSearchService::HIDDEN_STATUSES)
            ->with('skills')
            ->chunkById(200, fn ($jobs) => $jobs->each(fn (Job $job) => $this->match($user, $cv, $job)));
    }

    public function match(User $user, Cv $cv, Job $job): JobMatch
    {
        return $user->jobMatches()->updateOrCreate(['job_id' => $job->id], [
            ...$this->score($job, $cv->skills->pluck('name')->all()),
            'cv_id' => $cv->id,
            'model_version' => self::VERSION,
            'created_at' => now(),
        ]);
    }

    /**
     * @param  list<string>  $cvSkills
     * @return array{score: int, breakdown: array<string, int>, matched_skills: list<string>, missing_skills: list<string>}
     */
    public function score(Job $job, array $cvSkills): array
    {
        $config = config('matching');
        $wanted = $job->skills->pluck('name');
        $matched = $wanted->intersect($cvSkills)->values();

        $breakdown = [
            'skills' => $wanted->isEmpty() ? $config['unknown']['skills'] : (int) round($matched->count() / $wanted->count() * 100),
            'experience' => $config['experience'][$job->experience_level] ?? $config['unknown']['experience'],
            'contract' => $config['contract'][$job->contract_type] ?? $config['unknown']['contract'],
            'location' => $config['location'][match (true) {
                $job->work_mode === 'remote' => 'remote',
                in_array($job->city, $config['preferred_cities'], true) => 'preferred',
                default => 'other',
            }],
        ];

        return [
            'score' => (int) round(collect($breakdown)->map(fn (int $part, string $key) => $part * $config['weights'][$key])->sum()),
            'breakdown' => $breakdown,
            'matched_skills' => $matched->all(),
            'missing_skills' => $wanted->diff($cvSkills)->values()->all(),
        ];
    }
}
