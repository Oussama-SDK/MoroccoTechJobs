<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * An in-app notification (blueprint §7.14). Named AppNotification because Laravel already has a
 * Notification class. Title and message are built by NotificationResource from `type` and `data`.
 */
class AppNotification extends Model
{
    public const UPDATED_AT = null;

    protected $table = 'notifications';

    protected $fillable = ['job_id', 'type', 'data', 'read_at', 'created_at'];

    protected function casts(): array
    {
        return ['data' => 'array', 'read_at' => 'datetime'];
    }
}
