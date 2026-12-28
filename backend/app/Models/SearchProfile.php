<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A saved search (blueprint §7.13). */
class SearchProfile extends Model
{
    protected $fillable = ['name', 'keywords', 'locations', 'categories', 'experience_levels', 'source_ids', 'is_active'];

    protected $attributes = [
        'keywords' => '[]', 'locations' => '[]', 'categories' => '[]', 'experience_levels' => '[]', 'source_ids' => '[]',
        'is_active' => true,
    ];

    protected function casts(): array
    {
        return [
            'keywords' => 'array',
            'locations' => 'array',
            'categories' => 'array',
            'experience_levels' => 'array',
            'source_ids' => 'array',
            'is_active' => 'boolean',
        ];
    }
}
