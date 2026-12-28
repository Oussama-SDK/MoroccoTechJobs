<?php

namespace App\Models;

use App\Support\Text;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Company extends Model
{
    use HasFactory;

    protected $fillable = ['name', 'website', 'logo_url'];

    protected static function booted(): void
    {
        static::saving(fn (Company $c) => $c->normalized_name = Text::fold($c->name));
    }

    public function jobs(): HasMany
    {
        return $this->hasMany(Job::class);
    }
}
