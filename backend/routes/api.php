<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\HandoffController;
use App\Http\Controllers\Api\V1\InternalEventController;
use App\Http\Controllers\Api\V1\ModelEvaluationController;
use App\Http\Controllers\Api\V1\SessionController;
use App\Http\Controllers\Api\V1\SystemStatusController;
use App\Http\Middleware\VerifyInternalSignature;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::post('/auth/login', [AuthController::class, 'login']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/auth/logout', [AuthController::class, 'logout']);
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::get('/users', [AuthController::class, 'users']);
        Route::get('/dashboard/overview', [DashboardController::class, 'overview']);

        Route::get('/sessions', [SessionController::class, 'index']);
        Route::post('/sessions', [SessionController::class, 'store']);
        Route::get('/sessions/{id}', [SessionController::class, 'show']);
        Route::post('/sessions/{id}/upload', [SessionController::class, 'upload']);
        Route::post('/sessions/{id}/stream-token', [SessionController::class, 'streamToken']);
        Route::get('/sessions/{id}/timeline', [SessionController::class, 'timeline']);
        Route::get('/sessions/{id}/predictions', [SessionController::class, 'predictions']);
        Route::get('/sessions/{id}/safety', [SessionController::class, 'safety']);
        Route::post('/sessions/{id}/handoff', [HandoffController::class, 'requestHandoff']);
        Route::post('/sessions/{id}/handoff/acknowledge', [HandoffController::class, 'acknowledge']);
        Route::post('/sessions/{id}/release', [SessionController::class, 'release']);
        Route::post('/sessions/{id}/actions/{actionId}/status', [SessionController::class, 'updateActionStatus']);

        Route::get('/alerts', [HandoffController::class, 'alerts']);
        Route::get('/models', [ModelEvaluationController::class, 'models']);
        Route::get('/evaluation/summary', [ModelEvaluationController::class, 'summary']);
        Route::get('/system/status', [SystemStatusController::class, 'status']);
        Route::post('/system/process-queue', [SystemStatusController::class, 'processQueue']);
    });
});

Route::prefix('internal/v1')
    ->middleware(VerifyInternalSignature::class)
    ->group(function () {
        Route::post('/sessions/{id}/events', [InternalEventController::class, 'store']);
    });
