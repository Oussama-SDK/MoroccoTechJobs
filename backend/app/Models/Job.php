<?php

namespace App\Models;

use App\Support\Text;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/**
 * A canonical job vacancy (blueprint §7.4). Not to be confused with a queued job:
 * Laravel's queue uses the `queue_jobs` table (see docs/BUILD_LOG.md §3.4).
 */
class Job extends Model
{
    use HasFactory;

    public const EXPERIENCE_LEVELS = ['internship', 'junior', 'mid', 'senior'];

    public const CONTRACT_TYPES = ['CDI', 'CDD', 'internship', 'freelance'];

    public const WORK_MODES = ['on_site', 'hybrid', 'remote', 'unknown'];

    public const STATUSES = ['active', 'expired', 'closed', 'unverified'];

    protected $fillable = [
        'company_id', 'title', 'description', 'location', 'city', 'country', 'category',
        'experience_level', 'contract_type', 'work_mode', 'salary_min', 'salary_max',
        'salary_currency', 'published_at', 'expires_at', 'status', 'fingerprint',
    ];

    protected function casts(): array
    {
        return [
            'salary_min' => 'float',
            'salary_max' => 'float',
            'published_at' => 'datetime',
            'expires_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::saving(fn (Job $job) => $job->normalized_title = Text::fold($job->title));
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function skills(): BelongsToMany
    {
        return $this->belongsToMany(Skill::class, 'job_skills');
    }

    public function sources(): BelongsToMany
    {
        return $this->belongsToMany(Source::class, 'job_sources')
            ->using(JobSource::class)
            ->withPivot(['external_id', 'original_url', 'first_seen_at', 'last_seen_at']);
    }

    /** Users who bookmarked this job. */
    public function savedBy(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'saved_jobs');
    }

    /** Everything JobResource shows: the relations, plus is_saved and match_score for this user. */
    public function scopeWithUserData(Builder $query, ?User $user): void
    {
        $query->with(['company', 'skills', 'sources']);

        if ($user) {
            $query
                ->withExists(['savedBy as is_saved' => fn ($s) => $s->whereKey($user->getKey())])
                ->addSelect(['match_score' => JobMatch::query()->select('score')
                    ->whereColumn('job_id', 'jobs.id')->where('user_id', $user->getKey())]);
        }
    }
}
