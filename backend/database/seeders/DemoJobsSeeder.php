<?php

namespace Database\Seeders;

use App\Models\Company;
use App\Models\Job;
use App\Models\Skill;
use App\Models\Source;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Loads the fictional demo jobs from data/demo_jobs.json: the same 72 jobs, with the same IDs,
 * as the Angular mock API, so pages still on the mock (applications, CV matching) point at the
 * same vacancies. Dates are stored as "hours ago" and are relative to when you run the seeder.
 *
 * Regenerate the JSON after changing frontend/src/app/core/mock/mock-db.ts (see BUILD_LOG).
 */
class DemoJobsSeeder extends Seeder
{
    public function run(): void
    {
        $data = json_decode(file_get_contents(__DIR__.'/data/demo_jobs.json'), true, flags: JSON_THROW_ON_ERROR);
        $ago = fn (?int $hours) => $hours === null ? null : now()->subHours($hours);

        DB::transaction(function () use ($data, $ago) {
            foreach ($data['sources'] as $s) {
                Source::query()->forceCreate([
                    'id' => $s['id'],
                    'name' => $s['name'],
                    'base_url' => $s['base_url'],
                    'connector_type' => $s['connector_type'],
                    'is_enabled' => $s['is_enabled'],
                    'is_custom' => $s['is_custom'],
                    'collection_interval' => $s['collection_interval'],
                    'last_collected_at' => $ago($s['last_collected_hours_ago']),
                    'configuration' => $s['configuration'] ?: null,
                ]);
            }

            $companies = [];
            $skills = [];

            foreach ($data['jobs'] as $j) {
                $companyId = $j['company'] === null ? null
                    : ($companies[$j['company']] ??= Company::query()->create(['name' => $j['company']])->id);

                $job = Job::query()->forceCreate([
                    'id' => $j['id'],
                    'company_id' => $companyId,
                    'title' => $j['title'],
                    'description' => $j['description'],
                    'location' => $j['location'],
                    'city' => $j['city'],
                    'country' => $j['country'],
                    'category' => $j['category'],
                    'experience_level' => $j['experience_level'],
                    'contract_type' => $j['contract_type'],
                    'work_mode' => $j['work_mode'],
                    'salary_min' => $j['salary_min'],
                    'salary_max' => $j['salary_max'],
                    'salary_currency' => $j['salary_currency'],
                    'published_at' => $ago($j['published_hours_ago']),
                    'status' => $j['status'],
                ]);

                // A loop, not array_map(fn ...): arrow functions capture $skills by value,
                // so the cache would never fill and "Git" would be inserted twice.
                $skillIds = [];
                foreach ($j['skills'] as $name) {
                    $skillIds[] = $skills[$name] ??= Skill::query()->create(['name' => $name])->id;
                }
                $job->skills()->attach($skillIds);

                foreach ($j['sources'] as $link) {
                    $job->sources()->attach($link['source_id'], [
                        'original_url' => $link['original_url'],
                        'first_seen_at' => $ago($link['first_seen_hours_ago']),
                        'last_seen_at' => $ago($link['last_seen_hours_ago']),
                    ]);
                }
            }

            $user = User::query()->oldest('id')->firstOrFail();
            $user->savedJobs()->syncWithoutDetaching(
                collect($data['saved_job_ids'])->mapWithKeys(fn (int $id) => [$id => ['saved_at' => now()]])->all(),
            );
        });

        // PostgreSQL keeps a separate id counter; explicit ids above don't advance it.
        if (DB::getDriverName() === 'pgsql') {
            foreach (['sources', 'jobs'] as $table) {
                DB::statement("SELECT setval(pg_get_serial_sequence('$table', 'id'), (SELECT MAX(id) FROM $table))");
            }
        }
    }
}
