<?php

namespace Database\Factories;

use App\Models\Company;
use App\Models\Job;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Job> */
class JobFactory extends Factory
{
    public function definition(): array
    {
        return [
            'company_id' => Company::factory(),
            'title' => fake()->jobTitle(),
            'description' => fake()->paragraph(),
            'city' => 'Casablanca',
            'location' => 'Casablanca, Maroc',
            'category' => 'Backend',
            'experience_level' => 'junior',
            'contract_type' => 'CDI',
            'work_mode' => 'on_site',
            'published_at' => now()->subDays(fake()->numberBetween(0, 30)),
            'status' => 'active',
        ];
    }
}
