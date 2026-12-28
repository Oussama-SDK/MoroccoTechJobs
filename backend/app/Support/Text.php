<?php

namespace App\Support;

use Illuminate\Support\Str;

final class Text
{
    /**
     * Lower-case, accent-free, single-spaced: "  Développeur   PHP " -> "developpeur php".
     * Stored in the normalized_* columns and applied to search input, so both sides compare equal.
     */
    public static function fold(?string $value): string
    {
        return Str::of(Str::ascii((string) $value))->lower()->squish()->toString();
    }
}
