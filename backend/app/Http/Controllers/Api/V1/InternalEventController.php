<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Safety\SafetyKernelService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class InternalEventController extends Controller
{
    public function store(Request $request, string $id, SafetyKernelService $safetyKernel): JsonResponse
    {
        $payload = $request->all();
        $event = $payload['event'] ?? '';

        if ($event === 'safety.fail_closed') {
            $safety = $payload['safety'] ?? [];
            $safetyKernel->applyEvaluation(
                sessionId: $id,
                newState: $safety['state'] ?? 'HUMAN_REVIEW',
                distressLatched: true,
                reason: $payload['reason'] ?? 'Stream fail-closed triggered',
                eventType: 'fail_closed'
            );
            return response()->json(['success' => true]);
        }

        if ($event === 'affect.prediction' && isset($payload['prediction'])) {
            $pred = $payload['prediction'];
            $modelVersionId = DB::table('model_versions')->where('is_active', true)->value('id') ?? 1;

            $predId = DB::table('affect_predictions')->insertGetId([
                'session_id' => $id,
                'model_version_id' => $modelVersionId,
                'window_start_ms' => $pred['window']['start_ms'],
                'window_end_ms' => $pred['window']['end_ms'],
                'arousal' => $pred['affect']['arousal'],
                'valence' => $pred['affect']['valence'],
                'predicted_state' => $pred['affect']['state'],
                'confidence' => $pred['affect']['confidence'],
                'probabilities' => json_encode($pred['affect']['probabilities']),
                'created_at' => now(),
            ]);

            $safetyKernel->applyEvaluation(
                sessionId: $id,
                newState: $pred['safety']['state'],
                distressLatched: (bool) $pred['safety']['latched'],
                reason: $pred['safety']['reason'] ?? 'Live stream evaluation',
                predictionId: $predId
            );
        }

        return response()->json(['success' => true]);
    }
}
