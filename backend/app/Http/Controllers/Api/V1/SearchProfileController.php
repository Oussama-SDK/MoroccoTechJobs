<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\SearchProfileRequest;
use App\Http\Resources\SearchProfileResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

/** Saved searches (blueprint §9). */
class SearchProfileController extends Controller
{
    /** GET /search-profiles */
    public function index(Request $request): AnonymousResourceCollection
    {
        return SearchProfileResource::collection($request->user()->searchProfiles()->orderBy('id')->get());
    }

    /** POST /search-profiles */
    public function store(SearchProfileRequest $request): JsonResponse
    {
        $profile = $request->user()->searchProfiles()->create($request->validated());

        return (new SearchProfileResource($profile))->response()->setStatusCode(201);
    }

    /** PATCH /search-profiles/{id} */
    public function update(SearchProfileRequest $request, int $id): SearchProfileResource
    {
        $profile = $request->user()->searchProfiles()->findOrFail($id);
        $profile->update($request->validated());

        return new SearchProfileResource($profile);
    }

    /** DELETE /search-profiles/{id} */
    public function destroy(Request $request, int $id): Response
    {
        $request->user()->searchProfiles()->findOrFail($id)->delete();

        return response()->noContent();
    }
}
