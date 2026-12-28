<?php

namespace App\Http\Resources;

use App\Models\Source;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Source */
class SourceResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'base_url' => $this->base_url,
            'connector_type' => $this->connector_type,
            'is_enabled' => $this->is_enabled,
            'collection_interval' => $this->collection_interval,
            'last_collected_at' => $this->last_collected_at?->toIso8601ZuluString(),
            'jobs_count' => (int) $this->jobs_count,
            'is_custom' => $this->is_custom,
            'configuration' => (object) ($this->configuration ?? []), // {} rather than [] when empty
        ];
    }
}
