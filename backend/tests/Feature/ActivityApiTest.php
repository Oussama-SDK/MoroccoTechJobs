<?php

namespace Tests\Feature;

use App\Models\Job;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Applications, saved searches, notifications and their settings. */
class ActivityApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_tracking_an_application_from_start_to_finish(): void
    {
        $this->freezeSecond();
        $job = Job::factory()->create();

        $id = $this->postJson('/api/v1/applications', ['job_id' => $job->id, 'status' => 'SAVED'])
            ->assertCreated()
            ->assertJsonPath('data.job.id', $job->id)
            ->assertJsonPath('data.job.is_saved', false)
            ->assertJsonPath('data.applied_at', null)
            ->json('data.id');

        // Moving the card to "Applied" dates it; later moves keep that date.
        $this->patchJson("/api/v1/applications/{$id}", ['status' => 'APPLIED'])
            ->assertOk()->assertJsonPath('data.applied_at', now()->toIso8601ZuluString());
        $this->patchJson("/api/v1/applications/{$id}", ['status' => 'INTERVIEW', 'interview_date' => '2027-01-10T10:00:00+01:00', 'notes' => 'Call first'])
            ->assertOk()
            ->assertJsonPath('data.applied_at', now()->toIso8601ZuluString())
            ->assertJsonPath('data.interview_date', '2027-01-10T09:00:00Z')
            ->assertJsonPath('data.notes', 'Call first');

        $this->getJson('/api/v1/applications')->assertOk()->assertJsonCount(1, 'data');
        $this->deleteJson("/api/v1/applications/{$id}")->assertNoContent();
        $this->getJson("/api/v1/applications/{$id}")->assertNotFound();
    }

    public function test_bad_applications_are_refused(): void
    {
        $job = Job::factory()->create();
        $this->postJson('/api/v1/applications', ['job_id' => $job->id])->assertCreated()->assertJsonPath('data.status', 'SAVED');

        $this->postJson('/api/v1/applications', ['job_id' => $job->id])
            ->assertUnprocessable()->assertJsonPath('errors.job_id.0', 'You already track an application for this job.');
        $this->postJson('/api/v1/applications', ['job_id' => 999])->assertUnprocessable()->assertJsonValidationErrors('job_id');
        $this->postJson('/api/v1/applications', ['job_id' => $job->id, 'status' => 'HIRED'])->assertJsonValidationErrors('status');
    }

    public function test_another_persons_data_is_not_found(): void
    {
        $this->getJson('/api/v1/user'); // creates the local user first
        $other = User::factory()->create();
        $application = $other->applications()->create(['job_id' => Job::factory()->create()->id]);
        $profile = $other->searchProfiles()->create(['name' => 'Private']);
        $notification = $other->appNotifications()->create(['type' => 'application_reminder', 'data' => ['days' => 3]]);
        $cv = $other->cvs()->create(['original_filename' => 'private.pdf']);

        foreach (['/applications', '/search-profiles', '/notifications', '/ai/cv'] as $list) {
            $this->getJson("/api/v1{$list}")->assertOk()->assertJsonCount(0, 'data');
        }
        $this->patchJson("/api/v1/applications/{$application->id}", ['notes' => 'x'])->assertNotFound();
        $this->deleteJson("/api/v1/applications/{$application->id}")->assertNotFound();
        $this->deleteJson("/api/v1/search-profiles/{$profile->id}")->assertNotFound();
        $this->patchJson("/api/v1/notifications/{$notification->id}/read")->assertNotFound();
        $this->postJson("/api/v1/ai/cv/{$cv->id}/analyze")->assertNotFound();
    }

    public function test_saved_searches(): void
    {
        $this->postJson('/api/v1/search-profiles', ['name' => ''])
            ->assertUnprocessable()->assertJsonPath('errors.name.0', 'Give the saved search a name.');

        $id = $this->postJson('/api/v1/search-profiles', ['name' => 'Remote', 'keywords' => ['Angular'], 'locations' => [], 'experience_levels' => ['junior']])
            ->assertCreated()
            ->assertJsonPath('data.keywords', ['Angular'])
            ->assertJsonPath('data.source_ids', [])
            ->assertJsonPath('data.is_active', true)
            ->json('data.id');

        // Switching it off must not touch the rest.
        $this->patchJson("/api/v1/search-profiles/{$id}", ['is_active' => false])
            ->assertOk()->assertJsonPath('data.is_active', false)->assertJsonPath('data.keywords', ['Angular']);
        $this->deleteJson("/api/v1/search-profiles/{$id}")->assertNoContent();
        $this->getJson('/api/v1/search-profiles')->assertJsonCount(0, 'data');
    }

    public function test_notifications_can_be_read_in_both_languages(): void
    {
        $this->getJson('/api/v1/user');
        $user = User::query()->first();
        $first = $user->appNotifications()->create(['type' => 'collection_failed', 'data' => ['source' => 'ANAPEC', 'code' => 503]]);
        $user->appNotifications()->create(['type' => 'application_reminder', 'data' => ['days' => 3]]);

        $this->getJson('/api/v1/notifications')->assertJsonPath('data.1.title', 'ANAPEC collection failed');
        $this->getJson('/api/v1/notifications', ['Accept-Language' => 'fr'])->assertJsonPath('data.1.title', 'Échec de la collecte ANAPEC');

        $this->patchJson("/api/v1/notifications/{$first->id}/read")->assertNoContent();
        $this->assertSame(1, $user->appNotifications()->whereNull('read_at')->count());
        $this->postJson('/api/v1/notifications/read-all')->assertNoContent();
        $this->assertSame(0, $user->appNotifications()->whereNull('read_at')->count());
    }

    public function test_notification_settings_have_defaults_and_are_kept(): void
    {
        $defaults = ['email_enabled' => true, 'frequency' => 'daily', 'min_match_score' => 70, 'notify_on_collection_failure' => true];
        $this->getJson('/api/v1/notification-settings')->assertOk()->assertExactJson(['data' => $defaults]);

        $this->patchJson('/api/v1/notification-settings', ['frequency' => 'hourly', 'min_match_score' => 200])
            ->assertJsonValidationErrors(['frequency', 'min_match_score']);
        $this->patchJson('/api/v1/notification-settings', ['frequency' => 'weekly'])->assertOk();
        $this->getJson('/api/v1/notification-settings')->assertExactJson(['data' => [...$defaults, 'frequency' => 'weekly']]);
    }

    public function test_every_french_text_keeps_its_placeholders(): void
    {
        foreach (json_decode(file_get_contents(lang_path('fr.json')), true, flags: JSON_THROW_ON_ERROR) as $en => $fr) {
            preg_match_all('/:[a-z]+|\{[a-z]+\}/', $en, $a);
            preg_match_all('/:[a-z]+|\{[a-z]+\}/', $fr, $b);
            $this->assertEqualsCanonicalizing($a[0], $b[0], $en);
        }
    }
}
