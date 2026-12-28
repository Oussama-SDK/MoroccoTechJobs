<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One visit to a source by the collector (blueprint §7.15). */
class CollectionRun extends Model
{
    public $timestamps = false;

    protected $fillable = ['source_id', 'started_at', 'finished_at', 'status', 'jobs_found', 'jobs_created', 'duplicates_found', 'error_message'];

    protected function casts(): array
    {
        return ['started_at' => 'datetime', 'finished_at' => 'datetime'];
    }

    public function source(): BelongsTo
    {
        return $this->belongsTo(Source::class);
    }
}
