<?php

namespace Tests\Feature;

use App\Models\CollectionRun;
use App\Models\Job;
use App\Models\Source;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class SourceApiTest extends TestCase
{
    use RefreshDatabase;

    private const NEW_SITE = [
        'name' => 'Atlas Careers', 'base_url' => 'https://careers.atlas.ma', 'collection_interval' => 360, 'is_enabled' => true,
        'configuration' => ['method' => 'jsonld', 'start_url' => 'https://careers.atlas.ma/jobs'],
    ];

    public function test_adding_changing_and_deleting_a_site(): void
    {
        $id = $this->postJson('/api/v1/sources', self::NEW_SITE)
            ->assertCreated()
            ->assertJsonPath('data.connector_type', 'HTML')
            ->assertJsonPath('data.is_custom', true)
            ->assertJsonPath('data.jobs_count', 0)
            ->assertJsonPath('data.configuration.start_url', 'https://careers.atlas.ma/jobs')
            ->assertJsonStructure(['data' => ['configuration' => ['terms_confirmed_at']]])
            ->json('data.id');

        // The on/off switch sends one field; everything else stays.
        $this->patchJson("/api/v1/sources/{$id}", ['is_enabled' => false])
            ->assertOk()
            ->assertJsonPath('data.is_enabled', false)
            ->assertJsonPath('data.name', 'Atlas Careers')
            ->assertJsonPath('data.configuration.start_url', 'https://careers.atlas.ma/jobs');

        // Becoming a search link drops the settings that only make sense for collection.
        $this->patchJson("/api/v1/sources/{$id}", ['configuration' => ['method' => 'search_link', 'search_url_template' => 'https://careers.atlas.ma/?q={keyword}']])
            ->assertOk()
            ->assertJsonPath('data.connector_type', 'EXTERNAL')
            ->assertJsonPath('data.configuration', ['method' => 'search_link', 'search_url_template' => 'https://careers.atlas.ma/?q={keyword}']);

        $this->deleteJson("/api/v1/sources/{$id}")->assertNoContent();
        $this->getJson("/api/v1/sources/{$id}")->assertNotFound();
    }

    public function test_built_in_sites_keep_their_name_and_connector(): void
    {
        $source = Source::factory()->create(['name' => 'ReKrute', 'connector_type' => 'API', 'is_custom' => false]);

        $this->patchJson("/api/v1/sources/{$source->id}", ['name' => 'Hacked', 'collection_interval' => 720, 'configuration' => ['method' => 'rss', 'start_url' => 'https://www.rekrute.com/offres']])
            ->assertOk()
            ->assertJsonPath('data.name', 'ReKrute')
            ->assertJsonPath('data.connector_type', 'API')
            ->assertJsonPath('data.collection_interval', 720)
            ->assertJsonPath('data.configuration', ['start_url' => 'https://www.rekrute.com/offres']);

        // The dialog leaves start_url out when the field is emptied.
        $this->patchJson("/api/v1/sources/{$source->id}", ['configuration' => (object) []])->assertOk();
        $this->assertSame([], $source->refresh()->configuration);
    }

    public function test_the_same_site_cannot_be_added_twice(): void
    {
        $this->postJson('/api/v1/sources', self::NEW_SITE)->assertCreated();
        $this->postJson('/api/v1/sources', [...self::NEW_SITE, 'base_url' => 'http://www.careers.atlas.ma/other'])
            ->assertUnprocessable()->assertJsonPath('errors.base_url.0', 'This site is already in your sources.');
    }

    #[DataProvider('unsafeUrls')]
    public function test_links_to_private_networks_are_refused(string $url): void
    {
        $this->postJson('/api/v1/sources', [...self::NEW_SITE, 'base_url' => $url])->assertJsonValidationErrors('base_url');
        $this->postJson('/api/v1/sources', [...self::NEW_SITE, 'configuration' => ['method' => 'rss', 'start_url' => $url]])
            ->assertJsonValidationErrors('configuration.start_url');
        $this->assertDatabaseCount('sources', 0);
    }

    public static function unsafeUrls(): array
    {
        return array_map(fn (string $url) => [$url], [
            'not a link', 'ftp://example.com', 'javascript:alert(1)', 'https://user:pass@example.com',
            'http://localhost:8000', 'http://app.localhost', 'http://printer', 'http://nas.local', 'http://localhost.',
            'http://127.0.0.1', 'http://127.1', 'http://2130706433', 'http://0x7f.0.0.1', 'http://10.0.0.5', 'http://192.168.1.1',
            'http://172.16.0.1', 'http://169.254.169.254/latest/meta-data', 'http://100.64.0.1',
            'http://[::1]', 'http://[fd00::1]', 'http://[fe80::1]', 'http://[::ffff:127.0.0.1]', 'http://example.com\@127.0.0.1',
        ]);
    }

    public function test_search_links_need_a_placeholder(): void
    {
        $this->postJson('/api/v1/sources', [...self::NEW_SITE, 'configuration' => ['method' => 'search_link', 'search_url_template' => 'https://careers.atlas.ma/jobs']])
            ->assertJsonPath('errors', ['configuration.search_url_template' => ['The search link needs {keyword} or {city}.']]);
    }

    public function test_collecting_never_invents_results(): void
    {
        $on = Source::factory()->create(['is_enabled' => true]);
        $off = Source::factory()->create(['is_enabled' => false]);
        $link = Source::factory()->create(['connector_type' => 'EXTERNAL']);

        $message = fn (Source $s) => $this->postJson("/api/v1/sources/{$s->id}/collect")->assertUnprocessable()->json('message');
        $this->assertStringContainsString('isn’t built yet', $message($on));
        $this->assertStringContainsString('disabled', $message($off));
        $this->assertStringContainsString('search link', $message($link));

        $this->assertDatabaseCount('collection_runs', 0);
        $this->assertNull($on->refresh()->last_collected_at);
    }

    public function test_run_history_and_job_counts(): void
    {
        [$a, $b] = Source::factory()->count(2)->create();
        foreach ([[$a, 3], [$b, 2], [$a, 1]] as [$source, $days]) {
            CollectionRun::query()->create(['source_id' => $source->id, 'started_at' => now()->subDays($days), 'status' => 'success', 'jobs_found' => $days]);
        }
        foreach (['active', 'closed'] as $status) {
            Job::factory()->create(['status' => $status])->sources()->attach($a, ['first_seen_at' => now(), 'last_seen_at' => now()]);
        }

        $this->assertSame([1, 2, 3], array_column($this->getJson('/api/v1/collection-runs')->json('data'), 'jobs_found'));
        $this->getJson("/api/v1/sources/{$a->id}/runs")->assertJsonCount(2, 'data')->assertJsonPath('data.0.source_name', $a->name);
        $this->getJson("/api/v1/sources/{$a->id}")->assertJsonPath('data.jobs_count', 1); // the closed job is hidden everywhere
    }
}
