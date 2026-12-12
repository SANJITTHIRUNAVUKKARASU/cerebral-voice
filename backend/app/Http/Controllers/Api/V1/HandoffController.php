<?php

namespace App\Http\Controllers\Api\V1;

use App\Events\SessionUpdated;
use App\Http\Controllers\Controller;
use App\Services\Audit\AuditLogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class HandoffController extends Controller
{
    public function alerts(): JsonResponse
    {
        $alerts = DB::table('sessions')
            ->leftJoin('safety_states', 'sessions.id', '=', 'safety_states.session_id')
            ->leftJoin('handoff_events', 'sessions.id', '=', 'handoff_events.session_id')
            ->whereIn('sessions.safety_status', ['VULNERABLE', 'HUMAN_REVIEW'])
            ->select([
                'sessions.id as session_id',
                'sessions.session_code',
                'sessions.safety_status',
                'safety_states.distress_latched',
                'safety_states.latch_reason',
                'handoff_events.id as handoff_id',
                'handoff_events.status as handoff_status',
                'handoff_events.requested_at',
            ])
            ->orderByDesc('sessions.created_at')
            ->limit(50)
            ->get();

        return response()->json(['success' => true, 'data' => $alerts]);
    }

    public function requestHandoff(Request $request, string $id, AuditLogService $audit): JsonResponse
    {
        $handoffId = (string) Str::uuid();
        DB::table('handoff_events')->insert([
            'id' => $handoffId,
            'session_id' => $id,
            'status' => 'pending',
            'requested_at' => now(),
            'notes' => (string) $request->input('notes', 'Human review requested'),
        ]);

        $audit->record($request->user()?->id, $id, 'handoff.requested', 'handoff_event', $handoffId, [], $request->ip());
        try {
            event(new SessionUpdated($id, 'handoff.requested', ['handoff_id' => $handoffId]));
        } catch (\Throwable $e) {
            // Do not fail persisted handoff if Reverb broadcast is temporarily unavailable
        }

        return response()->json(['success' => true, 'data' => ['id' => $handoffId, 'status' => 'pending']], 201);
    }

    public function acknowledge(Request $request, string $id, AuditLogService $audit): JsonResponse
    {
        $userId = $request->user()?->id;
        DB::table('handoff_events')
            ->where('session_id', $id)
            ->where('status', 'pending')
            ->update([
                'assigned_to' => $userId,
                'status' => 'acknowledged',
                'acknowledged_at' => now(),
                'notes' => (string) $request->input('notes', 'Acknowledged by operator'),
            ]);

        $audit->record($userId, $id, 'handoff.acknowledged', 'session', $id, [], $request->ip());
        try {
            event(new SessionUpdated($id, 'handoff.acknowledged', ['assigned_to' => $userId]));
        } catch (\Throwable $e) {
            // Do not fail persisted acknowledgement if Reverb broadcast is temporarily unavailable
        }

        return response()->json(['success' => true, 'message' => 'Handoff acknowledged']);
    }
}
