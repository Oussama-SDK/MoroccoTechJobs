<?php

namespace App\Services\Analytics;

use App\Models\Application;
use App\Models\Job;
use App\Models\Source;
use App\Models\User;
use App\Services\Jobs\JobSearchService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Figures for the dashboard and the market page (blueprint §13). They count unique vacancies, not
 * advertisements, except bySource(). Closed and expired jobs are left out, as in the search.
 */
class MarketAnalytics
{
    public function overview(User $user): array
    {
        return [
            'total_jobs' => $this->jobs()->count(),
            'new_this_week' => $this->jobs()->where('published_at', '>=', now()->subWeek())->count(),
            'active_sources' => Source::query()->where('is_enabled', true)->count(),
            'companies_hiring' => $this->jobs()->distinct()->count('company_id'),
            'source_advertisements' => $this->jobs()->join('job_sources', 'job_sources.job_id', '=', 'jobs.id')->count(),
            'applications_in_progress' => $user->applications()->whereNotIn('status', Application::NOT_IN_PROGRESS)->count(),
        ];
    }

    /** Jobs per value of a column of `jobs`, e.g. 'city'. Never pass user input as the column. */
    public function byColumn(string $column): array
    {
        return $this->count($this->jobs()->whereNotNull($column), 'jobs.'.$column);
    }

    public function byCompany(int $limit): array
    {
        return $this->count($this->jobs()->join('companies', 'companies.id', '=', 'jobs.company_id'), 'companies.name', $limit);
    }

    /** Advertisements per site: a job published on two sites counts once for each. */
    public function bySource(): array
    {
        return $this->count(
            $this->jobs()->join('job_sources', 'job_sources.job_id', '=', 'jobs.id')->join('sources', 'sources.id', '=', 'job_sources.source_id'),
            'sources.name',
        );
    }

    /** Jobs published per day, oldest first, with a zero for days without any. */
    public function overTime(int $days): array
    {
        $from = now()->startOfDay()->subDays($days - 1);
        $counts = $this->jobs()
            ->where('published_at', '>=', $from)
            ->groupBy('day')
            ->selectRaw('date(published_at) as day, count(*) as total')
            ->pluck('total', 'day');

        return collect(range(0, $days - 1))
            ->map(fn (int $i) => $from->copy()->addDays($i)->toDateString())
            ->map(fn (string $date) => ['date' => $date, 'count' => (int) ($counts[$date] ?? 0)])
            ->all();
    }

    private function jobs(): Builder
    {
        return Job::query()->whereNotIn('jobs.status', JobSearchService::HIDDEN_STATUSES);
    }

    /** @return list<array{label: string, count: int}> most frequent first */
    private function count(Builder $query, string $column, ?int $limit = null): array
    {
        return $query
            ->groupBy($column)
            ->orderByDesc('total')->orderBy($column)
            ->when($limit, fn (Builder $q) => $q->limit($limit))
            ->get([$column.' as label', DB::raw('count(*) as total')])
            ->map(fn ($row) => ['label' => (string) $row->label, 'count' => (int) $row->total])
            ->all();
    }
}
