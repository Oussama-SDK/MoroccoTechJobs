<?php

namespace App\Http\Requests;

use App\Models\Job;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Query string of GET /api/v1/jobs (blueprint §9). Unknown values get a 422, not silently empty results. */
class SearchJobsRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'keyword' => ['nullable', 'string', 'max:100'],
            'city' => ['nullable', 'string', 'max:60'],
            'experience' => ['nullable', Rule::in(Job::EXPERIENCE_LEVELS)],
            'contract' => ['nullable', Rule::in(Job::CONTRACT_TYPES)],
            'work_mode' => ['nullable', Rule::in(Job::WORK_MODES)],
            'source' => ['nullable', 'integer', 'min:1'],
            'skill' => ['nullable', 'string', 'max:60'],
            'sort' => ['nullable', Rule::in(['published_at', 'match_score', 'title'])],
            'direction' => ['nullable', Rule::in(['asc', 'desc'])],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }
}
