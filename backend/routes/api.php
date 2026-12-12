<?php

use App\Http\Controllers\Api\V1\InternalEventController;
use App\Http\Controllers\Api\V1\SessionController;
use App\Http\Middleware\VerifyInternalSignature;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::middleware('auth:sanctum')->group(function () {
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
