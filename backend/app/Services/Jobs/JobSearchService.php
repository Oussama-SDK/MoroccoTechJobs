<?php

namespace App\Services\Jobs;

use App\Models\Job;
use App\Models\Skill;
use App\Models\Source;
use App\Models\User;
use App\Support\Text;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Job search and the lists built on it (blueprint §9 "Jobs"). Controllers stay thin:
 * they validate input, call this service, and wrap the result in a JobResource.
 */
class JobSearchService
{
    /** Hidden from every list: the vacancy is known to be gone. Old-but-unconfirmed jobs stay ("unverified"). */
    private const HIDDEN_STATUSES = ['expired', 'closed'];

    /**
     * @param  array{keyword?: string, city?: string, experience?: string, contract?: string, work_mode?: string,
     *               source?: int, skill?: string, sort?: string, direction?: string, per_page?: int}  $criteria
     */
    public function search(array $criteria, ?User $user): LengthAwarePaginator
    {
        $query = $this->listed($user);

        $this->applyKeyword($query, $criteria['keyword'] ?? null);

        $query
            ->when($criteria['city'] ?? null, fn (Builder $q, $v) => $q->where('city', $v))
            ->when($criteria['experience'] ?? null, fn (Builder $q, $v) => $q->where('experience_level', $v))
            ->when($criteria['contract'] ?? null, fn (Builder $q, $v) => $q->where('contract_type', $v))
            ->when($criteria['work_mode'] ?? null, fn (Builder $q, $v) => $q->where('work_mode', $v))
            ->when($criteria['source'] ?? null, fn (Builder $q, $v) => $q->whereHas('sources', fn ($s) => $s->whereKey($v)))
            ->when($criteria['skill'] ?? null, fn (Builder $q, $v) => $q->whereHas('skills', fn ($s) => $s->where('name', $v)));

        $direction = ($criteria['direction'] ?? 'desc') === 'asc' ? 'asc' : 'desc';
        match ($criteria['sort'] ?? 'published_at') {
            'title' => $query->orderBy('title', $direction),
            // 'match_score' falls back to newest first until job_matches exists (roadmap step 9).
            default => $query->orderBy('published_at', $direction),
        };
        $query->orderBy('id', $direction); // stable order across pages when dates tie

        return $query->paginate($criteria['per_page'] ?? 15)->withQueryString();
    }

    public function find(int $id, ?User $user): Job
    {
        return $this->listed($user)->findOrFail($id);
    }

    /** @return Collection<int, Job> */
    public function latest(int $limit, ?User $user): Collection
    {
        return $this->listed($user)->orderByDesc('published_at')->orderByDesc('id')->limit($limit)->get();
    }

    /**
     * "Recommended for you" on the dashboard.
     *
     * @return Collection<int, Job>
     */
    public function featured(int $limit, ?User $user): Collection
    {
        // TODO(you): choose what "recommended" means until CV matching exists (roadmap step 9).
        // Current behaviour: the newest jobs, i.e. the same as latest().
        return $this->latest($limit, $user);
    }

    /** Skill names with how many listed jobs ask for each, most requested first. */
    public function skillCounts(): array
    {
        return Skill::query()
            ->join('job_skills', 'job_skills.skill_id', '=', 'skills.id')
            ->join('jobs', 'jobs.id', '=', 'job_skills.job_id')
            ->whereNotIn('jobs.status', self::HIDDEN_STATUSES)
            ->groupBy('skills.id', 'skills.name')
            ->orderByDesc('count')->orderBy('skills.name')
            ->get(['skills.name as label', DB::raw('count(*) as count')])
            ->map(fn ($row) => ['label' => $row->label, 'count' => (int) $row->count])
            ->all();
    }

    /**
     * Options for the search page's filter dropdowns, each with its job count.
     * Enum labels are the raw values: the frontend translates them (EN/FR).
     */
    public function filterOptions(): array
    {
        $countBy = fn (string $column) => Job::query()
            ->whereNotIn('status', self::HIDDEN_STATUSES)
            ->whereNotNull($column)
            ->groupBy($column)
            ->orderByDesc('count')->orderBy($column)
            ->get([$column.' as value', DB::raw('count(*) as count')])
            ->map(fn ($row) => ['value' => (string) $row->value, 'label' => (string) $row->value, 'count' => (int) $row->count])
            ->all();

        $sources = Source::query()
            ->withCount(['jobs' => fn ($q) => $q->whereNotIn('status', self::HIDDEN_STATUSES)])
            ->orderBy('name')
            ->get()
            ->map(fn (Source $s) => ['value' => (string) $s->id, 'label' => $s->name, 'count' => $s->jobs_count])
            ->all();

        $skills = array_map(
            fn ($row) => ['value' => $row['label'], 'label' => $row['label'], 'count' => $row['count']],
            $this->skillCounts(),
        );

        return [
            'cities' => $countBy('city'),
            'experience_levels' => $countBy('experience_level'),
            'contract_types' => $countBy('contract_type'),
            'work_modes' => $countBy('work_mode'),
            'sources' => $sources,
            'skills' => $skills,
        ];
    }

    /** Base query for anything shown in a list: visible jobs, relations eager-loaded, is_saved for the user. */
    private function listed(?User $user): Builder
    {
        return Job::query()
            ->whereNotIn('status', self::HIDDEN_STATUSES)
            ->with(['company', 'skills', 'sources'])
            ->when($user, fn (Builder $q) => $q->withExists([
                'savedBy as is_saved' => fn ($s) => $s->whereKey($user->getKey()),
            ]));
    }

    /**
     * Every word must appear somewhere in the title, company, category or skills,
     * accent- and case-insensitively: "developpeur casablanca" is not a match unless both words are.
     */
    private function applyKeyword(Builder $query, ?string $keyword): void
    {
        // % and _ are LIKE wildcards; drop them so user input can't widen the match.
        $words = array_filter(explode(' ', str_replace(['%', '_'], '', Text::fold($keyword))));

        foreach ($words as $word) {
            $like = '%'.$word.'%';
            $query->where(fn (Builder $q) => $q
                ->where('normalized_title', 'like', $like)
                ->orWhereRaw('lower(category) like ?', [$like])
                ->orWhereHas('company', fn ($c) => $c->where('normalized_name', 'like', $like))
                ->orWhereHas('skills', fn ($s) => $s->where('normalized_name', 'like', $like)));
        }
    }
}
