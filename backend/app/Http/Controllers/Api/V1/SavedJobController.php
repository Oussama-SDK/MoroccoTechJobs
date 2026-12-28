<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\JobResource;
use App\Models\Job;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

/** Bookmarks (blueprint §9 "Saved jobs"). Saving twice or unsaving twice is harmless. */
class SavedJobController extends Controller
{
    /** GET /saved-jobs?page= */
    public function index(Request $request): AnonymousResourceCollection
    {
        $jobs = $request->user()->savedJobs()
            ->with(['company', 'skills', 'sources'])
            ->paginate(15);

        $jobs->getCollection()->each(fn (Job $job) => $job->setAttribute('is_saved', true));

        return JobResource::collection($jobs);
    }

    /** POST /saved-jobs/{job} */
    public function store(Request $request, Job $job): JsonResponse
    {
        $request->user()->savedJobs()->syncWithoutDetaching([$job->id => ['saved_at' => now()]]);

        return response()->json(['data' => ['job_id' => $job->id]], 201);
    }

    /** DELETE /saved-jobs/{job} */
    public function destroy(Request $request, Job $job): Response
    {
        $request->user()->savedJobs()->detach($job->id);

        return response()->noContent();
    }
}
