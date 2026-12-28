<?php

namespace App\Http\Resources;

use App\Models\AppNotification;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Builds the text from the notification's type and data, in the language of the request. @mixin AppNotification */
class NotificationResource extends JsonResource
{
    private const TEXTS = [
        'new_match' => [':score% match: :title', ':company, :city'],
        'daily_summary' => [':count new jobs yesterday', ':matching of them match your saved search “:search”.'],
        'collection_failed' => [':source collection failed', 'The site answered HTTP :code. It will be retried at the next scheduled run.'],
        'application_reminder' => ['Interview in :days days', 'Prepare for your interview: review the job description and your notes.'],
    ];

    public function toArray(Request $request): array
    {
        [$title, $message] = self::TEXTS[$this->type];

        return [
            'id' => $this->id,
            'job_id' => $this->job_id,
            'type' => $this->type,
            'title' => __($title, $this->data),
            'message' => __($message, $this->data),
            'read_at' => $this->read_at?->toIso8601ZuluString(),
            'created_at' => $this->created_at->toIso8601ZuluString(),
        ];
    }
}
