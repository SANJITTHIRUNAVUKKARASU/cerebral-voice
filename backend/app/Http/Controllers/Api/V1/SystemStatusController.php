<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Jobs\ProcessAudioJob;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Redis;
use Illuminate\Support\Facades\Storage;
use Throwable;

class SystemStatusController extends Controller
{
    public function status(): JsonResponse
    {
        $services = [];

        // 1. Laravel API
        $services[] = [
            'key' => 'backend',
            'name' => 'Laravel API (Backend)',
            'status' => 'running',
            'detail' => 'PHP ' . PHP_VERSION . ' · Port 8000',
            'command' => 'cd C:\\cerebralvoice; docker compose up -d backend',
        ];

        // 2. PostgreSQL
        try {
            $t0 = microtime(true);
            DB::select('SELECT 1');
            $ms = round((microtime(true) - $t0) * 1000, 1);
            $sessionsCount = DB::table('sessions')->count();
            $services[] = [
                'key' => 'postgres',
                'name' => 'PostgreSQL 17 Database',
                'status' => 'running',
                'detail' => "Connected ({$ms} ms) · {$sessionsCount} sessions",
                'command' => 'cd C:\\cerebralvoice; docker compose up -d postgres',
            ];
        } catch (Throwable $e) {
            $services[] = [
                'key' => 'postgres',
                'name' => 'PostgreSQL 17 Database',
                'status' => 'offline',
                'detail' => $e->getMessage(),
                'command' => 'cd C:\\cerebralvoice; docker compose up -d postgres',
            ];
        }

        // 3. Redis + Queue Depth
        $queuedJobs = 0;
        $redisOk = false;
        try {
            Redis::connection()->ping();
            $redisOk = true;
            $queuedJobs = (int) Redis::connection()->llen('queues:default');
            $services[] = [
                'key' => 'redis',
                'name' => 'Redis 7 Cache & Broker',
                'status' => 'running',
                'detail' => "PONG · {$queuedJobs} job(s) in queues:default",
                'command' => 'cd C:\\cerebralvoice; docker compose up -d redis',
            ];
        } catch (Throwable $e) {
            $services[] = [
                'key' => 'redis',
                'name' => 'Redis 7 Cache & Broker',
                'status' => 'offline',
                'detail' => $e->getMessage(),
                'command' => 'cd C:\\cerebralvoice; docker compose up -d redis',
            ];
        }

        // 4. Queue Worker inference check
        $stuckQueuedSessions = DB::table('sessions')->where('status', 'queued')->count();
        $failedJobs = DB::table('failed_jobs')->count();
        $queueStatus = ($redisOk && $stuckQueuedSessions === 0) ? 'running' : ($stuckQueuedSessions > 0 ? 'degraded' : 'offline');
        $services[] = [
            'key' => 'queue',
            'name' => 'Laravel Queue Worker (Redis)',
            'status' => $queueStatus,
            'detail' => $stuckQueuedSessions > 0
                ? "{$stuckQueuedSessions} session(s) waiting in 'queued' · {$failedJobs} failed job(s)"
                : "Active · {$queuedJobs} queued in Redis · {$failedJobs} failed job(s)",
            'command' => 'cd C:\\cerebralvoice; docker compose up --build -d backend queue',
            'actionable' => $stuckQueuedSessions > 0,
        ];

        // 5. Python AI Service
        $aiUrl = rtrim((string) env('AI_SERVICE_URL', 'http://ai-service:8001'), '/');
        try {
            $resp = Http::timeout(3)->get("{$aiUrl}/health");
            if ($resp->successful()) {
                $body = $resp->json();
                $services[] = [
                    'key' => 'ai-service',
                    'name' => 'Python FastAPI AI Service',
                    'status' => 'running',
                    'detail' => 'Model: ' . ($body['model_version'] ?? 'unknown') . ' · Port 8001',
                    'command' => 'cd C:\\cerebralvoice; docker compose restart ai-service',
                ];
            } else {
                throw new \RuntimeException('HTTP ' . $resp->status());
            }
        } catch (Throwable $e) {
            $services[] = [
                'key' => 'ai-service',
                'name' => 'Python FastAPI AI Service',
                'status' => 'offline',
                'detail' => $e->getMessage(),
                'command' => 'cd C:\\cerebralvoice; docker compose up -d ai-service',
            ];
        }

        // 6. Laravel Reverb WebSocket
        $reverbHost = (string) env('REVERB_HOST', 'reverb');
        $reverbPort = (int) env('REVERB_PORT', 8080);
        $fp = @fsockopen($reverbHost, $reverbPort, $errno, $errstr, 1.5);
        if ($fp) {
            fclose($fp);
            $services[] = [
                'key' => 'reverb',
                'name' => 'Laravel Reverb WebSocket',
                'status' => 'running',
                'detail' => "Listening on {$reverbHost}:{$reverbPort}",
                'command' => 'cd C:\\cerebralvoice; docker compose restart reverb',
            ];
        } else {
            $services[] = [
                'key' => 'reverb',
                'name' => 'Laravel Reverb WebSocket',
                'status' => 'offline',
                'detail' => $errstr ?: 'Connection refused',
                'command' => 'cd C:\\cerebralvoice; docker compose up -d reverb',
            ];
        }

        return response()->json([
            'success' => true,
            'data' => [
                'checked_at' => now()->toIso8601String(),
                'queued_sessions' => $stuckQueuedSessions,
                'services' => $services,
            ],
        ]);
    }

    public function processQueue(): JsonResponse
    {
        $queued = DB::table('sessions')
            ->where('status', 'queued')
            ->orderBy('created_at')
            ->get();

        $processed = 0;
        foreach ($queued as $session) {
            $asset = DB::table('audio_assets')->where('session_id', $session->id)->first();
            if ($asset) {
                $fullPath = Storage::disk('local')->path($asset->storage_path);
                if (file_exists($fullPath)) {
                    ProcessAudioJob::dispatchSync($session->id, $fullPath);
                    $processed++;
                }
            }
        }

        try {
            Redis::connection()->del('queues:default');
        } catch (Throwable $e) {
            // ignore
        }

        return response()->json([
            'success' => true,
            'data' => ['processed_count' => $processed],
        ]);
    }
}
