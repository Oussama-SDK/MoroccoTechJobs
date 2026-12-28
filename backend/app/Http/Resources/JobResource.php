<?php

namespace App\Http\Resources;

use App\Models\Job;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The JSON "view" of a job: the shape the Angular `Job` interface expects
 * (frontend/src/app/shared/models/index.ts). Change one, change the other.
 *
 * @mixin Job
 */
class JobResource extends JsonResource
{
    /** The full description is only sent by the detail endpoint; lists stay light. */
    private bool $withDescription = false;

    public function withDescription(): static
    {
        $this->withDescription = true;

        return $this;
    }

    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'company' => $this->company ? [
                'id' => $this->company->id,
                'name' => $this->company->name,
                'logo_url' => $this->company->logo_url,
            ] : null,
            'location' => $this->location,
            'city' => $this->city,
            'country' => $this->country,
            'category' => $this->category,
            'experience_level' => $this->experience_level,
            'contract_type' => $this->contract_type,
            'work_mode' => $this->work_mode,
            'salary_min' => $this->salary_min,
            'salary_max' => $this->salary_max,
            'salary_currency' => $this->salary_currency,
            'published_at' => $this->published_at?->toIso8601ZuluString(),
            'status' => $this->status,
            'skills' => $this->skills->pluck('name')->values(),
            'sources' => $this->sources->map(fn ($source) => [
                'source_id' => $source->id,
                'source_name' => $source->name,
                'original_url' => $source->pivot->original_url,
                'first_seen_at' => $source->pivot->first_seen_at?->toIso8601ZuluString(),
                'last_seen_at' => $source->pivot->last_seen_at?->toIso8601ZuluString(),
            ])->values(),
            'is_saved' => (bool) ($this->is_saved ?? false),
            'match_score' => $this->match_score === null ? null : (int) $this->match_score, // null until a CV is analysed
            'description' => $this->when($this->withDescription, fn () => $this->description),
        ];
    }
}
