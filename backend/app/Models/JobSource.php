<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\Pivot;

/** One advertisement of a vacancy on one site (blueprint §7.5). */
class JobSource extends Pivot
{
    protected $table = 'job_sources';

    public $incrementing = true;

    public $timestamps = false;

    protected function casts(): array
    {
        return [
            'first_seen_at' => 'datetime',
            'last_seen_at' => 'datetime',
            'raw_payload' => 'array',
        ];
    }
}
