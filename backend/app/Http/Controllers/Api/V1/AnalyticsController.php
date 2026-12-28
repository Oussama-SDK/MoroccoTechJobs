<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Analytics\MarketAnalytics;
use App\Services\Jobs\JobSearchService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Market figures (blueprint §9 "Analytics"). Experience and work mode are sent as raw values
 * ('junior', 'remote'): the front end translates them.
 */
class AnalyticsController extends Controller
{
    public function __construct(private readonly MarketAnalytics $analytics) {}

    public function overview(Request $request): JsonResponse
    {
        return $this->data($this->analytics->overview($request->user()));
    }

    public function byCity(): JsonResponse
    {
        return $this->data($this->analytics->byColumn('city'));
    }

    public function byCategory(): JsonResponse
    {
        return $this->data($this->analytics->byColumn('category'));
    }

    public function byExperience(): JsonResponse
    {
        return $this->data($this->analytics->byColumn('experience_level'));
    }

    public function byWorkMode(): JsonResponse
    {
        return $this->data($this->analytics->byColumn('work_mode'));
    }

    public function bySource(): JsonResponse
    {
        return $this->data($this->analytics->bySource());
    }

    /** ?limit= */
    public function topSkills(Request $request, JobSearchService $jobs): JsonResponse
    {
        return $this->data(array_slice($jobs->skillCounts(), 0, $this->number($request, 'limit', 12, 100)));
    }

    /** ?limit= */
    public function topCompanies(Request $request): JsonResponse
    {
        return $this->data($this->analytics->byCompany($this->number($request, 'limit', 8, 100)));
    }

    /** ?days= */
    public function overTime(Request $request): JsonResponse
    {
        return $this->data($this->analytics->overTime($this->number($request, 'days', 60, 365)));
    }

    private function number(Request $request, string $key, int $default, int $max): int
    {
        return max(1, min($max, (int) $request->query($key, $default)));
    }

    private function data(array $data): JsonResponse
    {
        return response()->json(['data' => $data]);
    }
}
