<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\SearchJobsRequest;
use App\Http\Resources\JobResource;
use App\Services\Jobs\JobSearchService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/** Read-only job endpoints (blueprint §9 "Jobs"). Logic lives in JobSearchService. */
class JobController extends Controller
{
    public function __construct(private readonly JobSearchService $jobs) {}

    /** GET /jobs?keyword=&city=&experience=&contract=&work_mode=&source=&skill=&sort=&direction=&page=&per_page= */
    public function index(SearchJobsRequest $request): AnonymousResourceCollection
    {
        return JobResource::collection($this->jobs->search($request->validated(), $request->user()));
    }

    /** GET /jobs/{id} */
    public function show(Request $request, int $id): JobResource
    {
        return (new JobResource($this->jobs->find($id, $request->user())))->withDescription();
    }

    /** GET /jobs/latest?limit= */
    public function latest(Request $request): AnonymousResourceCollection
    {
        return JobResource::collection($this->jobs->latest($this->limit($request, 8), $request->user()));
    }

    /** GET /jobs/featured?limit= */
    public function featured(Request $request): AnonymousResourceCollection
    {
        return JobResource::collection($this->jobs->featured($this->limit($request, 5), $request->user()));
    }

    /** GET /jobs/skills */
    public function skills(): JsonResponse
    {
        return response()->json(['data' => $this->jobs->skillCounts()]);
    }

    /** GET /jobs/filters */
    public function filters(): JsonResponse
    {
        return response()->json(['data' => $this->jobs->filterOptions()]);
    }

    private function limit(Request $request, int $default): int
    {
        return max(1, min(50, (int) $request->query('limit', $default)));
    }
}
