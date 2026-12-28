<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** How well a job fits the user's CV (blueprint §7.12). One row per user and job: the latest score. */
class JobMatch extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['job_id', 'cv_id', 'score', 'breakdown', 'matched_skills', 'missing_skills', 'model_version', 'created_at'];

    protected function casts(): array
    {
        return [
            'score' => 'integer',
            'breakdown' => 'array',
            'matched_skills' => 'array',
            'missing_skills' => 'array',
        ];
    }

    public function job(): BelongsTo
    {
        return $this->belongsTo(Job::class);
    }
}
