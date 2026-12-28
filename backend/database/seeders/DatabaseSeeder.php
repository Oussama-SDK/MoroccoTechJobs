<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    // Note: no WithoutModelEvents here. The models fill their normalized_* columns in "saving" events.

    /**
     * Seed the application's database: php artisan migrate:fresh --seed
     */
    public function run(): void
    {
        // The single local user (see App\Http\Middleware\ActAsLocalUser).
        User::query()->firstOrCreate(
            ['email' => 'local@localhost'],
            ['name' => 'Local user', 'password' => Str::random(40)],
        );

        $this->call([DemoJobsSeeder::class, DemoActivitySeeder::class]);
    }
}
