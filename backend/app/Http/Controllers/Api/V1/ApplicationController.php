<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ApplicationRequest;
use App\Http\Resources\ApplicationResource;
use App\Models\Application;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

/**
 * The applications board (blueprint §9). Every query starts from the user, so another person's
 * application is simply not found.
 */
class ApplicationController extends Controller
{
    /** GET /applications */
    public function index(Request $request): AnonymousResourceCollection
    {
        return ApplicationResource::collection(
            $request->user()->applications()->with($this->job($request))->orderBy('id')->get(),
        );
    }

    /** GET /applications/{id} */
    public function show(Request $request, int $id): ApplicationResource
    {
        return $this->resource($request, $request->user()->applications()->findOrFail($id));
    }

    /** POST /applications */
    public function store(ApplicationRequest $request): JsonResponse
    {
        $application = $request->user()->applications()->create($request->fields());

        return $this->resource($request, $application)->response()->setStatusCode(201);
    }

    /** PATCH /applications/{id} */
    public function update(ApplicationRequest $request, int $id): ApplicationResource
    {
        $application = $request->user()->applications()->findOrFail($id);
        $application->update($request->fields());

        return $this->resource($request, $application);
    }

    /** DELETE /applications/{id} */
    public function destroy(Request $request, int $id): Response
    {
        $request->user()->applications()->findOrFail($id)->delete();

        return response()->noContent();
    }

    private function resource(Request $request, Application $application): ApplicationResource
    {
        return new ApplicationResource($application->load($this->job($request)));
    }

    private function job(Request $request): array
    {
        return ['job' => fn ($q) => $q->withUserData($request->user())];
    }
}
