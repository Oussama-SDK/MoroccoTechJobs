<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\Job;
use App\Models\Source;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\DemoActivitySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AnalyticsApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_figures_count_vacancies_once_and_skip_closed_jobs(): void
    {
        $atlas = Company::factory()->create(['name' => 'Atlas']);
        [$a, $b] = Source::factory()->count(2)->create();
        $seen = ['first_seen_at' => now(), 'last_seen_at' => now()];

        $both = Job::factory()->create(['company_id' => $atlas, 'city' => 'Rabat', 'published_at' => now()]);
        $both->sources()->attach([$a->id => $seen, $b->id => $seen]);
        Job::factory()->create(['company_id' => $atlas, 'city' => 'Rabat', 'published_at' => now()->subDays(2)])->sources()->attach($a, $seen);
        Job::factory()->create(['company_id' => null, 'city' => 'Fès', 'work_mode' => 'remote', 'published_at' => now()->subDays(40)]);
        Job::factory()->create(['city' => 'Agadir', 'status' => 'closed', 'published_at' => now()])->sources()->attach($a, $seen);
        $this->postJson('/api/v1/applications', ['job_id' => $both->id, 'status' => 'APPLIED'])->assertCreated();

        $this->getJson('/api/v1/analytics/overview')->assertOk()->assertExactJson(['data' => [
            'total_jobs' => 3, 'new_this_week' => 2, 'active_sources' => 2, 'companies_hiring' => 1,
            'source_advertisements' => 3, 'applications_in_progress' => 1,
        ]]);
        $this->figures('jobs-by-city', [['label' => 'Rabat', 'count' => 2], ['label' => 'Fès', 'count' => 1]]);
        $this->figures('jobs-by-work-mode', [['label' => 'on_site', 'count' => 2], ['label' => 'remote', 'count' => 1]]);
        $this->figures('jobs-by-source', [['label' => $a->name, 'count' => 2], ['label' => $b->name, 'count' => 1]]);
        $this->figures('top-companies?limit=1', [['label' => 'Atlas', 'count' => 2]]);
        $this->figures('jobs-over-time?days=3', [
            ['date' => now()->subDays(2)->toDateString(), 'count' => 1],
            ['date' => now()->subDay()->toDateString(), 'count' => 0],
            ['date' => now()->toDateString(), 'count' => 1],
        ]);
    }

    public function test_demo_data_fills_every_page_and_can_be_added_only_once(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->seed(DemoActivitySeeder::class); // a second run changes nothing

        foreach (['applications' => 7, 'sources' => 10, 'collection-runs' => 50, 'ai/cv' => 1, 'ai/matches' => 20, 'notifications' => 5, 'search-profiles' => 2] as $path => $count) {
            $this->assertCount($count, $this->getJson("/api/v1/{$path}")->assertOk()->json('data'), $path);
        }
        foreach (['jobs-by-city', 'jobs-by-category', 'jobs-by-experience', 'jobs-by-work-mode', 'jobs-by-source', 'top-skills', 'top-companies'] as $path) {
            $this->assertNotEmpty($this->getJson("/api/v1/analytics/{$path}")->assertOk()->json('data'), $path);
        }
    }

    private function figures(string $path, array $expected): void
    {
        $this->getJson("/api/v1/analytics/{$path}")->assertOk()->assertExactJson(['data' => $expected]);
    }
}
