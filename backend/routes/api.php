<?php

use App\Http\Controllers\Api\V1\JobController;
use App\Http\Controllers\Api\V1\SavedJobController;
use Illuminate\Support\Facades\Route;

// Served at /api/v1/... (Laravel adds /api). Endpoint list: blueprint §9.
// Endpoints not listed here are still answered by the Angular mock API
// (frontend/src/app/core/mock/mock-api.interceptor.ts, SERVED_BY_LARAVEL).
Route::prefix('v1')->group(function () {
    Route::get('/user', fn (Illuminate\Http\Request $request) => $request->user());

    // Jobs. Fixed paths first, so "latest" is never read as an {id}.
    Route::get('/jobs', [JobController::class, 'index']);
    Route::get('/jobs/latest', [JobController::class, 'latest']);
    Route::get('/jobs/featured', [JobController::class, 'featured']);
    Route::get('/jobs/skills', [JobController::class, 'skills']);
    Route::get('/jobs/filters', [JobController::class, 'filters']);
    Route::get('/jobs/{id}', [JobController::class, 'show'])->whereNumber('id');

    // Saved jobs.
    Route::get('/saved-jobs', [SavedJobController::class, 'index']);
    Route::post('/saved-jobs/{job}', [SavedJobController::class, 'store'])->whereNumber('job');
    Route::delete('/saved-jobs/{job}', [SavedJobController::class, 'destroy'])->whereNumber('job');
});
