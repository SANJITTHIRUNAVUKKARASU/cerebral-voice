<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Jobs\ProcessAudioJob;
use App\Services\AI\StreamTokenService;
use App\Services\Safety\SafetyKernelService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class SessionController extends Controller
{
    public function index(): JsonResponse
    {
        $sessions = DB::table('sessions')->orderByDesc('created_at')->limit(50)->get();
        return response()->json(['success' => true, 'data' => $sessions]);
    }

    public function show(string $id): JsonResponse
    {
        $session = DB::table('sessions')->where('id', $id)->first();
        if (!$session) {
            return response()->json(['success' => false, 'message' => 'Session not found'], 404);
        }
        $safety = DB::table('safety_states')->where('session_id', $id)->first();
        $audio = DB::table('audio_assets')->where('session_id', $id)->first();
        return response()->json([
            'success' => true,
            'data' => [
                'session' => $session,
                'safety' => $safety,
                'audio_asset' => $audio,
            ],
        ]);
    }

    public function timeline(string $id): JsonResponse
    {
        $predictions = DB::table('affect_predictions')->where('session_id', $id)->orderBy('window_start_ms')->get();
        $safetyEvents = DB::table('safety_events')->where('session_id', $id)->orderBy('created_at')->get();
        $actions = DB::table('recommended_actions')->where('session_id', $id)->orderBy('created_at')->get();

        return response()->json([
            'success' => true,
            'data' => [
                'predictions' => $predictions,
                'safety_events' => $safetyEvents,
                'recommended_actions' => $actions,
            ],
        ]);
    }

    public function predictions(string $id): JsonResponse
    {
        $predictions = DB::table('affect_predictions')->where('session_id', $id)->orderBy('window_start_ms')->get();
        return response()->json(['success' => true, 'data' => $predictions]);
    }

    public function safety(string $id): JsonResponse
    {
        $safety = DB::table('safety_states')->where('session_id', $id)->first();
        $events = DB::table('safety_events')->where('session_id', $id)->orderBy('created_at')->get();
        return response()->json(['success' => true, 'data' => ['state' => $safety, 'events' => $events]]);
    }

    public function updateActionStatus(Request $request, string $id, string $actionId): JsonResponse
    {
        $validated = $request->validate([
            'status' => 'required|in:acknowledged,completed',
        ]);

        $updated = DB::table('recommended_actions')
            ->where('id', $actionId)
            ->where('session_id', $id)
            ->update([
                'status' => $validated['status'],
                'updated_at' => now(),
            ]);

        if (!$updated) {
            return response()->json(['success' => false, 'message' => 'Recommended action not found'], 404);
        }

        DB::table('audit_logs')->insert([
            'id' => (string) Str::uuid(),
            'user_id' => $request->user()?->id,
            'session_id' => $id,
            'action' => 'recommended_action.' . $validated['status'],
            'entity_type' => 'recommended_action',
            'entity_id' => $actionId,
            'metadata' => json_encode(['status' => $validated['status']]),
            'ip_address' => $request->ip(),
            'created_at' => now(),
        ]);

        return response()->json(['success' => true, 'message' => 'Action updated']);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'input_type' => 'required|in:upload,microphone',
            'language' => 'required|string|max:16',
            'consent_confirmed' => 'required|boolean|accepted',
            'metadata' => 'nullable|array',
        ]);

        $id = (string) Str::uuid();
        $code = 'CV-' . random_int(10000, 99999);

        DB::transaction(function () use ($id, $code, $validated, $request) {
            DB::table('sessions')->insert([
                'id' => $id,
                'session_code' => $code,
                'created_by' => $request->user()?->id ?? 1,
                'input_type' => $validated['input_type'],
                'language' => $validated['language'],
                'consent_confirmed' => $validated['consent_confirmed'],
                'status' => 'created',
                'safety_status' => 'NORMAL',
                'metadata' => json_encode($validated['metadata'] ?? []),
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('safety_states')->insert([
                'id' => (string) Str::uuid(),
                'session_id' => $id,
                'current_state' => 'NORMAL',
                'distress_latched' => false,
                'version' => 1,
                'updated_at' => now(),
            ]);
        });

        return response()->json([
            'success' => true,
            'data' => DB::table('sessions')->where('id', $id)->first(),
        ], 201);
    }

    public function upload(Request $request, string $id): JsonResponse
    {
        $request->validate([
            'audio' => 'required|file|mimes:wav,x-wav|max:51200',
            'sample_rate' => 'required|integer|in:8000,16000',
        ]);

        $file = $request->file('audio');
        $storedPath = $file->storeAs('audio', "{$id}.wav");
        $fullPath = Storage::disk('local')->path($storedPath);

        $assetId = (string) Str::uuid();
        DB::table('audio_assets')->insert([
            'id' => $assetId,
            'session_id' => $id,
            'storage_path' => $storedPath,
            'mime_type' => $file->getMimeType() ?? 'audio/wav',
            'sample_rate' => (int) $request->input('sample_rate'),
            'channels' => 1,
            'file_size' => $file->getSize(),
        ]);

        DB::table('sessions')->where('id', $id)->update(['status' => 'queued', 'updated_at' => now()]);
        ProcessAudioJob::dispatchAfterResponse($id, $fullPath);

        return response()->json([
            'success' => true,
            'data' => [
                'session_id' => $id,
                'audio_asset_id' => $assetId,
                'status' => 'queued',
                'message' => 'Audio submitted for processing',
            ],
        ], 202);
    }

    public function streamToken(Request $request, string $id, StreamTokenService $tokens): JsonResponse
    {
        $token = $tokens->issueForSession($id, $request->user()?->id ?? 1);
        return response()->json(['success' => true, 'data' => ['token' => $token]]);
    }

    public function release(Request $request, string $id, SafetyKernelService $safetyKernel): JsonResponse
    {
        $user = $request->user();
        if (!$user || !in_array($user->role, ['admin', 'supervisor'], true)) {
            return response()->json(['success' => false, 'message' => 'Unauthorized to release safety latch'], 403);
        }

        $reason = (string) $request->input('reason', 'Authorized supervisor review completed');
        $state = $safetyKernel->releaseLatch($id, $user->id, $reason);

        return response()->json(['success' => true, 'data' => $state]);
    }
}
