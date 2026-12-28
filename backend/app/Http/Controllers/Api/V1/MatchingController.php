<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\CvResource;
use App\Http\Resources\JobMatchResource;
use App\Http\Resources\JobResource;
use App\Models\Cv;
use App\Services\Jobs\JobSearchService;
use App\Services\Matching\MatchingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** CVs and match scores (blueprint §9 "AI", §12). */
class MatchingController extends Controller
{
    public function __construct(
        private readonly MatchingService $matching,
        private readonly JobSearchService $jobs,
    ) {}

    /** GET /ai/cv */
    public function cvs(Request $request): AnonymousResourceCollection
    {
        return CvResource::collection($request->user()->cvs()->with('skills')->orderByDesc('id')->get());
    }

    /** POST /ai/cv/upload: the new CV replaces the previous one for matching. */
    public function upload(Request $request): JsonResponse
    {
        $request->validate(['cv' => ['required', 'file', 'mimes:pdf', 'max:5120']], [
            'cv.required' => __('Choose a PDF file to upload.'),
            'cv.mimes' => __('The CV must be a PDF file.'),
            'cv.max' => __('The CV must be 5 MB or smaller.'),
            'cv.uploaded' => __('The CV must be 5 MB or smaller.'),
        ]);

        $user = $request->user();
        $file = $request->file('cv');
        $path = $file->store("cvs/{$user->id}", 'local'); // random name, outside the public folder

        $cv = DB::transaction(function () use ($user, $file, $path) {
            $user->cvs()->update(['is_active' => false]);

            return $user->cvs()->create([
                'original_filename' => mb_substr($file->getClientOriginalName(), 0, 255),
                'file_path' => $path,
                'is_active' => true,
            ]);
        });

        return (new CvResource($cv))->response()->setStatusCode(201);
    }

    /** POST /ai/cv/{id}/analyze */
    public function analyze(Request $request, int $id): CvResource
    {
        return new CvResource($this->matching->analyze($request->user(), $request->user()->cvs()->findOrFail($id)));
    }

    /** POST /ai/match/{id} */
    public function match(Request $request, int $id): JobMatchResource
    {
        $job = $this->jobs->find($id, $request->user());
        $match = $this->matching->match($request->user(), $this->analyzedCv($request), $job);
        $job->setAttribute('match_score', $match->score);

        return new JobMatchResource($match->setRelation('job', $job));
    }

    /** GET /ai/recommendations?limit= */
    public function recommendations(Request $request): AnonymousResourceCollection
    {
        $limit = max(1, min(50, (int) $request->query('limit', 10)));

        return JobResource::collection($this->jobs->bestMatches($limit, $request->user(), config('matching.recommended_from')));
    }

    /** GET /ai/matches: the latest calculations, best score first among those made together. */
    public function matches(Request $request): AnonymousResourceCollection
    {
        return JobMatchResource::collection(
            $request->user()->jobMatches()
                ->with(['job' => fn ($q) => $q->withUserData($request->user())])
                ->orderByDesc('created_at')->orderByDesc('score')->orderBy('id')
                ->limit(20)->get(),
        );
    }

    private function analyzedCv(Request $request): Cv
    {
        $cv = $request->user()->cvs()->with('skills')->where('is_active', true)->first();

        return $cv?->analyzed_at ? $cv : throw ValidationException::withMessages([
            'cv' => $cv
                ? __('Extract the skills of your CV first, on the CV matching page.')
                : __('Upload your CV first, on the CV matching page.'),
        ]);
    }
}
