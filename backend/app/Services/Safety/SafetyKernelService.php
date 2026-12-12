<?php

namespace App\Services\Safety;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class SafetyKernelService
{
    /**
     * Authoritative, transactional safety state transition with row-level locking.
     * Once latched, only an authorized supervisor/admin release() can clear the latch.
     */
    public function applyEvaluation(
        string $sessionId,
        string $newState,
        bool $distressLatched,
        string $reason,
        ?int $predictionId = null,
        string $eventType = 'distress_detected',
        array $metadata = []
    ): object {
        return DB::transaction(function () use (
            $sessionId,
            $newState,
            $distressLatched,
            $reason,
            $predictionId,
            $eventType,
            $metadata
        ) {
            $state = DB::table('safety_states')
                ->where('session_id', $sessionId)
                ->lockForUpdate()
                ->first();

            if (!$state) {
                throw new RuntimeException("Safety state not found for session {$sessionId}");
            }

            $previousState = $state->current_state;

            // Fail-closed: an existing latch cannot be cleared, and VULNERABLE never auto-downgrades to NORMAL
            $finalLatched = $state->distress_latched || $distressLatched;
            if ($finalLatched) {
                $finalState = 'HUMAN_REVIEW';
            } elseif ($previousState === 'VULNERABLE' && $newState === 'NORMAL') {
                $finalState = 'VULNERABLE';
            } else {
                $finalState = $newState;
            }

            DB::table('safety_states')
                ->where('id', $state->id)
                ->update([
                    'current_state' => $finalState,
                    'distress_latched' => $finalLatched,
                    'latch_reason' => $finalLatched ? ($state->latch_reason ?: $reason) : null,
                    'latched_at' => $finalLatched ? ($state->latched_at ?: now()) : null,
                    'version' => $state->version + 1,
                    'updated_at' => now(),
                ]);

            DB::table('sessions')
                ->where('id', $sessionId)
                ->update([
                    'safety_status' => $finalState,
                    'updated_at' => now(),
                ]);

            $eventId = (string) Str::uuid();
            DB::table('safety_events')->insert([
                'id' => $eventId,
                'session_id' => $sessionId,
                'event_type' => $eventType,
                'previous_state' => $previousState,
                'new_state' => $finalState,
                'reason' => $reason,
                'prediction_id' => $predictionId,
                'metadata' => json_encode($metadata),
                'created_at' => now(),
            ]);

            $action = $finalState === 'HUMAN_REVIEW' ? 'HANDOFF' : ($finalState === 'VULNERABLE' ? 'EMPATHISE' : 'CONTINUE');
            DB::table('recommended_actions')->insert([
                'id' => (string) Str::uuid(),
                'session_id' => $sessionId,
                'safety_event_id' => $eventId,
                'action' => $action,
                'reason' => $reason,
                'status' => 'pending',
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return DB::table('safety_states')->where('id', $state->id)->first();
        });
    }

    public function releaseLatch(string $sessionId, int $authorizedUserId, string $reason): object
    {
        return DB::transaction(function () use ($sessionId, $authorizedUserId, $reason) {
            $state = DB::table('safety_states')
                ->where('session_id', $sessionId)
                ->lockForUpdate()
                ->first();

            if (!$state) {
                throw new RuntimeException("Safety state not found for session {$sessionId}");
            }

            $previousState = $state->current_state;

            DB::table('safety_states')
                ->where('id', $state->id)
                ->update([
                    'current_state' => 'NORMAL',
                    'distress_latched' => false,
                    'released_by' => $authorizedUserId,
                    'released_at' => now(),
                    'version' => $state->version + 1,
                    'updated_at' => now(),
                ]);

            DB::table('sessions')
                ->where('id', $sessionId)
                ->update([
                    'safety_status' => 'NORMAL',
                    'updated_at' => now(),
                ]);

            DB::table('safety_events')->insert([
                'id' => (string) Str::uuid(),
                'session_id' => $sessionId,
                'event_type' => 'release',
                'previous_state' => $previousState,
                'new_state' => 'NORMAL',
                'reason' => $reason,
                'metadata' => json_encode(['released_by' => $authorizedUserId]),
                'created_at' => now(),
            ]);

            return DB::table('safety_states')->where('id', $state->id)->first();
        });
    }
}
