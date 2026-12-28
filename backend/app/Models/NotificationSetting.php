<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** One row per user. The defaults apply until the user saves the form for the first time. */
class NotificationSetting extends Model
{
    public const FREQUENCIES = ['instant', 'daily', 'weekly', 'never'];

    public $timestamps = false;

    public $incrementing = false;

    protected $primaryKey = 'user_id';

    protected $fillable = ['email_enabled', 'frequency', 'min_match_score', 'notify_on_collection_failure'];

    protected $attributes = [
        'email_enabled' => true, 'frequency' => 'daily', 'min_match_score' => 70, 'notify_on_collection_failure' => true,
    ];

    protected function casts(): array
    {
        return ['email_enabled' => 'boolean', 'min_match_score' => 'integer', 'notify_on_collection_failure' => 'boolean'];
    }
}
