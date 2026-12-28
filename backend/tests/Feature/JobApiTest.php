<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\Job;
use App\Models\Skill;
use App\Models\Source;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class JobApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_search_returns_the_paginated_shape_the_frontend_expects(): void
    {
        Job::factory()->count(3)->create();

        $this->getJson('/api/v1/jobs?per_page=2')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('meta.last_page', 2)
            ->assertJsonStructure(['data' => [[
                'id', 'title', 'company' => ['id', 'name', 'logo_url'], 'city', 'experience_level',
                'contract_type', 'work_mode', 'published_at', 'status', 'skills', 'sources', 'is_saved', 'match_score',
            ]]])
            ->assertJsonMissingPath('data.0.description'); // lists stay light
    }

    public function test_keyword_ignores_accents_and_case_and_needs_every_word(): void
    {
        $laravel = Skill::factory()->create(['name' => 'Laravel']);
        Job::factory()->create(['title' => 'Développeur PHP'])->skills()->attach($laravel);
        Job::factory()->create(['title' => 'Développeur Java']);
        Job::factory()->create(['title' => 'Data Analyst', 'company_id' => Company::factory()->create(['name' => 'Développement Atlas'])]);

        $titles = fn (string $q) => collect($this->getJson('/api/v1/jobs?keyword='.urlencode($q))->json('data'))->pluck('title')->sort()->values()->all();

        $this->assertSame(['Développeur Java', 'Développeur PHP'], $titles('DEVELOPPEUR'));
        $this->assertSame(['Développeur PHP'], $titles('developpeur laravel')); // second word matched via skills
        $this->assertSame(['Data Analyst'], $titles('atlas'));                  // matched via company
        $this->assertSame([], $titles('dev_ph'));                               // "_" is not a LIKE wildcard here
        $this->assertCount(3, $titles('%'));                                    // only wildcards = no keyword filter
    }

    public function test_filters_combine(): void
    {
        $source = Source::factory()->create();
        $match = Job::factory()->create(['city' => 'Rabat', 'contract_type' => 'CDD', 'work_mode' => 'remote']);
        $match->sources()->attach($source, ['first_seen_at' => now(), 'last_seen_at' => now()]);
        Job::factory()->create(['city' => 'Rabat', 'contract_type' => 'CDI', 'work_mode' => 'remote']);
        Job::factory()->create(['city' => 'Fès', 'contract_type' => 'CDD', 'work_mode' => 'remote']);

        $this->getJson("/api/v1/jobs?city=Rabat&contract=CDD&work_mode=remote&source={$source->id}")
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $match->id)
            ->assertJsonPath('data.0.sources.0.source_name', $source->name);
    }

    public function test_unknown_filter_values_are_rejected(): void
    {
        $this->getJson('/api/v1/jobs?experience=wizard')->assertUnprocessable()->assertJsonValidationErrors('experience');
    }

    public function test_closed_and_expired_jobs_are_hidden(): void
    {
        Job::factory()->create(['status' => 'unverified']);
        $closed = Job::factory()->create(['status' => 'closed']);
        Job::factory()->create(['status' => 'expired']);

        $this->getJson('/api/v1/jobs')->assertJsonPath('meta.total', 1);
        $this->getJson("/api/v1/jobs/{$closed->id}")->assertNotFound();
    }

    public function test_detail_includes_the_description_and_unknown_ids_are_a_clean_404(): void
    {
        $job = Job::factory()->create(['description' => 'Missions : ...']);

        $this->getJson("/api/v1/jobs/{$job->id}")->assertOk()->assertJsonPath('data.description', 'Missions : ...');
        $this->getJson('/api/v1/jobs/999')->assertNotFound()->assertExactJson(['message' => 'Resource not found.']);
    }

    public function test_filter_options_count_jobs_per_value(): void
    {
        Job::factory()->count(2)->create(['city' => 'Rabat']);
        Job::factory()->create(['city' => 'Tanger']);

        $this->getJson('/api/v1/jobs/filters')
            ->assertOk()
            ->assertJsonPath('data.cities.0', ['value' => 'Rabat', 'label' => 'Rabat', 'count' => 2])
            ->assertJsonPath('data.cities.1.count', 1);
    }

    public function test_saving_and_unsaving_in_single_user_mode(): void
    {
        $job = Job::factory()->create();

        $this->postJson("/api/v1/saved-jobs/{$job->id}")->assertCreated()->assertJsonPath('data.job_id', $job->id);
        $this->postJson("/api/v1/saved-jobs/{$job->id}")->assertCreated(); // saving twice is harmless

        $this->assertSame(1, User::count(), 'the local user is created once, on first use');
        $this->getJson("/api/v1/jobs/{$job->id}")->assertJsonPath('data.is_saved', true);
        $this->getJson('/api/v1/saved-jobs')->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.is_saved', true);

        $this->deleteJson("/api/v1/saved-jobs/{$job->id}")->assertNoContent();
        $this->getJson("/api/v1/jobs/{$job->id}")->assertJsonPath('data.is_saved', false);
    }
}
