<?php

namespace App\Http\Resources;

use App\Models\Cv;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** The file path is private and never sent. @mixin Cv */
class CvResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'original_filename' => $this->original_filename,
            'is_active' => $this->is_active,
            'created_at' => $this->created_at->toIso8601ZuluString(),
            'analyzed' => $this->analyzed_at !== null,
            'skills' => $this->skills->pluck('name')->values(),
        ];
    }
}
