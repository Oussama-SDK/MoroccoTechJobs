<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<\App\Models\Source> */
class SourceFactory extends Factory
{
    public function definition(): array
    {
        return [
            'name' => fake()->unique()->domainWord(),
            'base_url' => 'https://example.com/'.fake()->unique()->slug(2),
            'connector_type' => 'HTML',
        ];
    }
}
