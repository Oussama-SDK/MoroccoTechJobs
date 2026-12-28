<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Source extends Model
{
    use HasFactory;

    protected $fillable = [
        'name', 'base_url', 'connector_type', 'is_enabled', 'is_custom',
        'collection_interval', 'last_collected_at', 'configuration',
    ];

    protected function casts(): array
    {
        return [
            'is_enabled' => 'boolean',
            'is_custom' => 'boolean',
            'collection_interval' => 'integer',
            'last_collected_at' => 'datetime',
            'configuration' => 'array',
        ];
    }

    public function jobs(): BelongsToMany
    {
        return $this->belongsToMany(Job::class, 'job_sources')->using(JobSource::class);
    }
}
