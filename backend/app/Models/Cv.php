<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/** An uploaded CV (blueprint §7.11). The PDF stays on the private disk; its text is never stored. */
class Cv extends Model
{
    protected $fillable = ['original_filename', 'file_path', 'is_active', 'analyzed_at'];

    protected function casts(): array
    {
        return ['is_active' => 'boolean', 'analyzed_at' => 'datetime'];
    }

    public function skills(): BelongsToMany
    {
        return $this->belongsToMany(Skill::class, 'cv_skills')->orderBy('name');
    }
}
