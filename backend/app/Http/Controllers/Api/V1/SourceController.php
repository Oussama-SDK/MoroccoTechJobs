<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\SourceRequest;
use App\Http\Resources\CollectionRunResource;
use App\Http\Resources\SourceResource;
use App\Models\CollectionRun;
use App\Models\Source;
use App\Services\Jobs\JobSearchService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

/** Job sites and their collection history (blueprint §9 "Sources and collection"). */
class SourceController extends Controller
{
    /** GET /sources */
    public function index(): AnonymousResourceCollection
    {
        return SourceResource::collection(Source::query()->withCount($this->listedJobs())->orderBy('id')->get());
    }

    /** GET /sources/{source} */
    public function show(Source $source): SourceResource
    {
        return $this->resource($source);
    }

    /** POST /sources */
    public function store(SourceRequest $request): JsonResponse
    {
        $source = Source::query()->create([...$request->fields(), 'is_custom' => true]);

        return $this->resource($source)->response()->setStatusCode(201);
    }

    /** PATCH /sources/{source} */
    public function update(SourceRequest $request, Source $source): SourceResource
    {
        $source->update($request->fields());

        return $this->resource($source);
    }

    /** DELETE /sources/{source}: its jobs stay, only their links to this site go. */
    public function destroy(Source $source): Response
    {
        $source->delete();

        return response()->noContent();
    }

    /**
     * POST /sources/{source}/collect
     *
     * There is no collector yet (blueprint §5–6), so this explains why nothing happens instead of
     * reporting invented results.
     */
    public function collect(Source $source): JsonResponse
    {
        return response()->json(['message' => match (true) {
            $source->connector_type === 'EXTERNAL' => __(':name is a search link: there is nothing to collect.', ['name' => $source->name]),
            ! $source->is_enabled => __(':name is disabled. Enable it before collecting.', ['name' => $source->name]),
            default => __('Automatic collection isn’t built yet. The jobs shown are demo data.'),
        }], 422);
    }

    /** GET /sources/{source}/runs */
    public function runs(Source $source): AnonymousResourceCollection
    {
        return CollectionRunResource::collection($this->latestRuns()->whereBelongsTo($source)->get());
    }

    /** GET /collection-runs */
    public function allRuns(): AnonymousResourceCollection
    {
        return CollectionRunResource::collection($this->latestRuns()->get());
    }

    private function latestRuns()
    {
        return CollectionRun::query()->with('source')->orderByDesc('started_at')->orderByDesc('id')->limit(50);
    }

    private function resource(Source $source): SourceResource
    {
        return new SourceResource($source->loadCount($this->listedJobs()));
    }

    private function listedJobs(): array
    {
        return ['jobs' => fn ($q) => $q->whereNotIn('status', JobSearchService::HIDDEN_STATUSES)];
    }
}
