<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * What the user does with the catalog (blueprint §7.9–7.15): applications, CVs and match scores,
 * saved searches, notifications, plus the history of collection runs.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('applications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('job_id')->constrained()->cascadeOnDelete();
            $table->string('status', 16)->default('SAVED');
            $table->timestamp('applied_at')->nullable();
            $table->timestamp('interview_date')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->unique(['user_id', 'job_id']); // one card per vacancy on the board
        });

        Schema::create('cvs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('original_filename');
            $table->string('file_path')->nullable(); // on the private disk; null for the demo CV
            $table->boolean('is_active')->default(true);
            $table->timestamp('analyzed_at')->nullable();
            $table->timestamps();
        });

        // Skills found in a CV. Kept per CV (the blueprint's user_skills), so a new CV starts clean.
        Schema::create('cv_skills', function (Blueprint $table) {
            $table->foreignId('cv_id')->constrained()->cascadeOnDelete();
            $table->foreignId('skill_id')->constrained()->cascadeOnDelete();
            $table->primary(['cv_id', 'skill_id']);
        });

        Schema::create('job_matches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('job_id')->constrained()->cascadeOnDelete();
            $table->foreignId('cv_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedTinyInteger('score'); // 0–100
            $table->json('breakdown');
            $table->json('matched_skills');
            $table->json('missing_skills');
            $table->string('model_version', 32);
            $table->timestamp('created_at');
            $table->unique(['user_id', 'job_id']); // the latest score replaces the previous one
        });

        Schema::create('search_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->json('keywords');
            $table->json('locations');
            $table->json('categories');
            $table->json('experience_levels');
            $table->json('source_ids');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // The text is built from type + data when it is read, so it follows the interface language.
        Schema::create('notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('job_id')->nullable()->constrained()->nullOnDelete();
            $table->string('type', 32);
            $table->json('data');
            $table->timestamp('read_at')->nullable();
            $table->timestamp('created_at');
        });

        Schema::create('notification_settings', function (Blueprint $table) {
            $table->foreignId('user_id')->primary()->constrained()->cascadeOnDelete();
            $table->boolean('email_enabled')->default(true);
            $table->string('frequency', 16)->default('daily');
            $table->unsignedTinyInteger('min_match_score')->default(70);
            $table->boolean('notify_on_collection_failure')->default(true);
        });

        Schema::create('collection_runs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('source_id')->constrained()->cascadeOnDelete();
            $table->timestamp('started_at')->index();
            $table->timestamp('finished_at')->nullable();
            $table->string('status', 16);
            $table->unsignedInteger('jobs_found')->default(0);
            $table->unsignedInteger('jobs_created')->default(0);
            $table->unsignedInteger('duplicates_found')->default(0);
            $table->text('error_message')->nullable();
        });
    }

    public function down(): void
    {
        foreach (['collection_runs', 'notification_settings', 'notifications', 'search_profiles',
            'job_matches', 'cv_skills', 'cvs', 'applications'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
