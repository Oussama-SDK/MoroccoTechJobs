<?php

namespace App\Http\Requests;

use App\Models\Application;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

/** POST /applications and PATCH /applications/{id}. The job can only be chosen when creating. */
class ApplicationRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            ...$this->isMethod('post') ? ['job_id' => [
                'required', 'integer', Rule::exists('jobs', 'id'),
                Rule::unique('applications', 'job_id')->where('user_id', $this->user()->id),
            ]] : [],
            'status' => ['sometimes', Rule::in(Application::STATUSES)],
            'applied_at' => ['nullable', 'date'],
            'interview_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:5000'],
        ];
    }

    public function messages(): array
    {
        return [
            'job_id.exists' => __('This job no longer exists.'),
            'job_id.unique' => __('You already track an application for this job.'),
            'notes.max' => __('Keep the notes under 5,000 characters.'),
        ];
    }

    /** Validated fields, with dates in UTC like every other date in the database. */
    public function fields(): array
    {
        $fields = $this->validated();
        foreach (['applied_at', 'interview_date'] as $date) {
            if (isset($fields[$date])) {
                $fields[$date] = Carbon::parse($fields[$date])->utc();
            }
        }

        return $fields;
    }
}
