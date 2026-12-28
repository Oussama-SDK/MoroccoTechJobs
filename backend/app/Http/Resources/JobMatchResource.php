<?php

namespace App\Http\Resources;

use App\Models\JobMatch;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin JobMatch */
class JobMatchResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'job' => new JobResource($this->job),
            'cv_id' => $this->cv_id,
            'score' => $this->score,
            'breakdown' => $this->breakdown,
            'matched_skills' => $this->matched_skills,
            'missing_skills' => $this->missing_skills,
            'explanation' => $this->explanation(),
            'model_version' => $this->model_version,
            'created_at' => $this->created_at->toIso8601ZuluString(),
        ];
    }

    /** Written when it is read, so it follows the interface language. */
    private function explanation(): string
    {
        return implode(' ', [
            $this->matched_skills
                ? __('Your CV covers :skills.', ['skills' => implode(', ', $this->matched_skills)])
                : __('Your CV covers none of the listed skills.'),
            $this->missing_skills
                ? __('Missing: :skills.', ['skills' => implode(', ', $this->missing_skills)])
                : __('No skill gaps detected.'),
            __('Experience fit :experience/100, location fit :location/100.', [
                'experience' => $this->breakdown['experience'], 'location' => $this->breakdown['location'],
            ]),
        ]);
    }
}
