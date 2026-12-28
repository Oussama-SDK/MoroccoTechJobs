<?php

namespace App\Http\Requests;

use App\Models\Job;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** POST /search-profiles and PATCH /search-profiles/{id} (which may send only what changed). */
class SearchProfileRequest extends FormRequest
{
    public function rules(): array
    {
        $list = ['sometimes', 'array', 'max:30'];
        $text = ['required', 'string', 'max:60'];

        return [
            'name' => [$this->isMethod('post') ? 'required' : 'sometimes', 'filled', 'string', 'max:100'],
            'keywords' => $list, 'keywords.*' => $text,
            'locations' => $list, 'locations.*' => $text,
            'categories' => $list, 'categories.*' => $text,
            'experience_levels' => $list, 'experience_levels.*' => [Rule::in(Job::EXPERIENCE_LEVELS)],
            'source_ids' => $list, 'source_ids.*' => ['integer'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => __('Give the saved search a name.'),
            'name.filled' => __('Give the saved search a name.'),
            'name.max' => __('Keep the name under 100 characters.'),
        ];
    }
}
