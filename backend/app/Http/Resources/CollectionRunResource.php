<?php

namespace App\Http\Resources;

use App\Models\CollectionRun;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin CollectionRun */
class CollectionRunResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'source_id' => $this->source_id,
            'source_name' => $this->source->name,
            'started_at' => $this->started_at->toIso8601ZuluString(),
            'finished_at' => $this->finished_at?->toIso8601ZuluString(),
            'status' => $this->status,
            'jobs_found' => $this->jobs_found,
            'jobs_created' => $this->jobs_created,
            'duplicates_found' => $this->duplicates_found,
            'error_message' => $this->error_message,
        ];
    }
}
