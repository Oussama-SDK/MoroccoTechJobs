<?php

namespace App\Models;

use App\Support\Text;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Skill extends Model
{
    use HasFactory;

    public $timestamps = false;

    protected $fillable = ['name', 'category'];

    protected static function booted(): void
    {
        static::saving(fn (Skill $s) => $s->normalized_name = Text::fold($s->name));
    }

    public function jobs(): BelongsToMany
    {
        return $this->belongsToMany(Job::class, 'job_skills');
    }
}
