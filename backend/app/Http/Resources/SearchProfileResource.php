<?php

namespace App\Http\Resources;

use App\Models\SearchProfile;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin SearchProfile */
class SearchProfileResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return $this->only([
            'id', 'name', 'keywords', 'locations', 'categories', 'experience_levels', 'source_ids', 'is_active',
        ]);
    }
}
