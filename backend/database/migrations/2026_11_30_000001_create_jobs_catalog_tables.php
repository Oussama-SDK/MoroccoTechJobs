<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Job catalog (blueprint §7.2–7.7): where vacancies come from, who publishes them,
 * the canonical vacancies themselves, and the skills they ask for.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sources', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->text('base_url');
            $table->string('connector_type', 16); // API, HTML, RSS, EXTERNAL
            $table->boolean('is_enabled')->default(true);
            $table->boolean('is_custom')->default(false); // added by the user (deletable)
            $table->unsignedInteger('collection_interval')->default(360); // minutes
            $table->timestamp('last_collected_at')->nullable();
            $table->json('configuration')->nullable(); // non-secret settings only
            $table->timestamps();
        });

        Schema::create('companies', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('normalized_name')->unique(); // deduplication key: "Anfa Fintech" = "ANFA FINTECH"
            $table->text('website')->nullable();
            $table->text('logo_url')->nullable();
            $table->timestamps();
        });

        Schema::create('skills', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('normalized_name')->unique();
            $table->string('category')->nullable();
        });

        Schema::create('jobs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title');
            // Lower-case, accent-free copy of the title: lets "developpeur" find "Développeur"
            // with a plain LIKE, on SQLite as well as PostgreSQL.
            $table->string('normalized_title')->index();
            $table->text('description')->nullable();
            $table->string('location')->nullable();
            $table->string('city')->nullable()->index();
            $table->string('country')->default('Morocco');
            $table->string('category')->nullable();
            $table->string('experience_level', 16)->nullable()->index();
            $table->string('contract_type', 16)->nullable()->index();
            $table->string('work_mode', 16)->default('unknown')->index();
            $table->decimal('salary_min', 10, 2)->nullable();
            $table->decimal('salary_max', 10, 2)->nullable();
            $table->string('salary_currency', 3)->nullable();
            $table->timestamp('published_at')->nullable()->index();
            $table->timestamp('expires_at')->nullable();
            $table->string('status', 16)->default('active')->index();
            $table->string('fingerprint')->nullable()->index(); // deduplication level 1 (§8)
            $table->timestamps();
        });

        // One canonical vacancy, many advertisements of it (§7.5).
        Schema::create('job_sources', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_id')->constrained()->cascadeOnDelete();
            $table->foreignId('source_id')->constrained()->cascadeOnDelete();
            $table->string('external_id')->nullable();
            $table->text('original_url')->nullable();
            $table->timestamp('first_seen_at');
            $table->timestamp('last_seen_at');
            $table->json('raw_payload')->nullable();
            $table->unique(['source_id', 'external_id']);
        });

        Schema::create('job_skills', function (Blueprint $table) {
            $table->foreignId('job_id')->constrained()->cascadeOnDelete();
            $table->foreignId('skill_id')->constrained()->cascadeOnDelete();
            $table->primary(['job_id', 'skill_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('job_skills');
        Schema::dropIfExists('job_sources');
        Schema::dropIfExists('jobs');
        Schema::dropIfExists('skills');
        Schema::dropIfExists('companies');
        Schema::dropIfExists('sources');
    }
};
