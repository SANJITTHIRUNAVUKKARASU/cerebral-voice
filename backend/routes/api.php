<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\InternalEventController;
use App\Http\Controllers\Api\V1\SessionController;
use App\Http\Middleware\VerifyInternalSignature;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::post('/auth/login', [AuthController::class, 'login']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/auth/logout', [AuthController::class, 'logout']);
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::get('/dashboard/overview', [DashboardController::class, 'overview']);

        Route::get('/sessions', [SessionController::class, 'index']);
        Route::post('/sessions', [SessionController::class, 'store']);
        Route::post('/sessions/{id}/upload', [SessionController::class, 'upload']);
        Route::post('/sessions/{id}/stream-token', [SessionController::class, 'streamToken']);
        Route::post('/sessions/{id}/release', [SessionController::class, 'release']);
    });
});

Route::prefix('internal/v1')
    ->middleware(VerifyInternalSignature::class)
    ->group(function () {
        Route::post('/sessions/{id}/events', [InternalEventController::class, 'store']);
    });
