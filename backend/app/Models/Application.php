<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A vacancy the user is following on the applications board (blueprint §7.9). */
class Application extends Model
{
    public const STATUSES = ['SAVED', 'APPLIED', 'SCREENING', 'INTERVIEW', 'TECHNICAL_TEST', 'OFFER', 'REJECTED', 'WITHDRAWN'];

    /** Not counted as "in progress": nothing sent yet, or already over. */
    public const NOT_IN_PROGRESS = ['SAVED', 'REJECTED', 'WITHDRAWN'];

    protected $fillable = ['job_id', 'status', 'applied_at', 'interview_date', 'notes'];

    protected $attributes = ['status' => 'SAVED'];

    protected function casts(): array
    {
        return ['applied_at' => 'datetime', 'interview_date' => 'datetime'];
    }

    protected static function booted(): void
    {
        // Moving a card to "Applied" without giving a date means "today".
        static::saving(function (Application $a) {
            if ($a->status === 'APPLIED') {
                $a->applied_at ??= now();
            }
        });
    }

    public function job(): BelongsTo
    {
        return $this->belongsTo(Job::class);
    }
}
