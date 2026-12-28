<?php

namespace App\Services\Matching;

use App\Models\Skill;
use App\Support\Text;
use Illuminate\Support\Collection;

/**
 * Finds skills in free text by looking for the names the job catalog already knows. No AI: a skill
 * is reported only if it is written in the text, and one that no job asks for would not change a score.
 */
class SkillExtractor
{
    /** @return Collection<int, Skill> */
    public function fromText(string $text): Collection
    {
        $text = Text::fold($text);
        $aliases = config('matching.aliases', []);

        return Skill::query()->orderBy('name')->get()->filter(function (Skill $skill) use ($text, $aliases) {
            foreach ([$skill->name, ...($aliases[$skill->name] ?? [])] as $spelling) {
                if ($this->contains($text, Text::fold($spelling))) {
                    return true;
                }
            }

            return false;
        })->values();
    }

    /** Whole words only, so "Java" isn't found in "JavaScript" and "SQL" isn't found in "MySQL". */
    private function contains(string $text, string $word): bool
    {
        return preg_match('/(?<![a-z0-9])'.preg_quote($word, '/').'(?![a-z0-9+#])/', $text) === 1;
    }
}
