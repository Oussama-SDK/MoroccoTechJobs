<?php

use App\Http\Controllers\Api\V1\AnalyticsController;
use App\Http\Controllers\Api\V1\ApplicationController;
use App\Http\Controllers\Api\V1\JobController;
use App\Http\Controllers\Api\V1\MatchingController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\SavedJobController;
use App\Http\Controllers\Api\V1\SearchProfileController;
use App\Http\Controllers\Api\V1\SourceController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// Served at /api/v1/... (Laravel adds /api). Endpoint list: blueprint §9.
// Not built: /auth/* (the app has a single local user, see ActAsLocalUser).
Route::prefix('v1')->whereNumber(['id', 'job', 'source'])->group(function () {
    Route::get('/user', fn (Request $request) => $request->user());

    // Jobs. Fixed paths first, so "latest" is never read as an {id}.
    Route::get('/jobs', [JobController::class, 'index']);
    Route::get('/jobs/latest', [JobController::class, 'latest']);
    Route::get('/jobs/featured', [JobController::class, 'featured']);
    Route::get('/jobs/skills', [JobController::class, 'skills']);
    Route::get('/jobs/filters', [JobController::class, 'filters']);
    Route::get('/jobs/{id}', [JobController::class, 'show']);

    // Saved jobs.
    Route::get('/saved-jobs', [SavedJobController::class, 'index']);
    Route::post('/saved-jobs/{job}', [SavedJobController::class, 'store']);
    Route::delete('/saved-jobs/{job}', [SavedJobController::class, 'destroy']);

    // Applications.
    Route::get('/applications', [ApplicationController::class, 'index']);
    Route::post('/applications', [ApplicationController::class, 'store']);
    Route::get('/applications/{id}', [ApplicationController::class, 'show']);
    Route::patch('/applications/{id}', [ApplicationController::class, 'update']);
    Route::delete('/applications/{id}', [ApplicationController::class, 'destroy']);

    // Analytics.
    Route::prefix('analytics')->controller(AnalyticsController::class)->group(function () {
        Route::get('/overview', 'overview');
        Route::get('/jobs-by-city', 'byCity');
        Route::get('/jobs-by-category', 'byCategory');
        Route::get('/jobs-by-experience', 'byExperience');
        Route::get('/jobs-by-work-mode', 'byWorkMode');
        Route::get('/jobs-by-source', 'bySource');
        Route::get('/jobs-over-time', 'overTime');
        Route::get('/top-skills', 'topSkills');
        Route::get('/top-companies', 'topCompanies');
    });

    // Sources and collection.
    Route::get('/sources', [SourceController::class, 'index']);
    Route::post('/sources', [SourceController::class, 'store']);
    Route::get('/sources/{source}', [SourceController::class, 'show']);
    Route::patch('/sources/{source}', [SourceController::class, 'update']);
    Route::delete('/sources/{source}', [SourceController::class, 'destroy']);
    Route::post('/sources/{source}/collect', [SourceController::class, 'collect']);
    Route::get('/sources/{source}/runs', [SourceController::class, 'runs']);
    Route::get('/collection-runs', [SourceController::class, 'allRuns']);

    // CV matching.
    Route::prefix('ai')->controller(MatchingController::class)->group(function () {
        Route::get('/cv', 'cvs');
        Route::post('/cv/upload', 'upload');
        Route::post('/cv/{id}/analyze', 'analyze');
        Route::post('/match/{id}', 'match');
        Route::get('/recommendations', 'recommendations');
        Route::get('/matches', 'matches');
    });

    // Notifications and saved searches.
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::post('/notifications/read-all', [NotificationController::class, 'readAll']);
    Route::patch('/notifications/{id}/read', [NotificationController::class, 'read']);
    Route::get('/notification-settings', [NotificationController::class, 'settings']);
    Route::patch('/notification-settings', [NotificationController::class, 'updateSettings']);
    Route::get('/search-profiles', [SearchProfileController::class, 'index']);
    Route::post('/search-profiles', [SearchProfileController::class, 'store']);
    Route::patch('/search-profiles/{id}', [SearchProfileController::class, 'update']);
    Route::delete('/search-profiles/{id}', [SearchProfileController::class, 'destroy']);
});
