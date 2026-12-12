<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class ModelEvaluationController extends Controller
{
    public function models(): JsonResponse
    {
        $models = DB::table('model_versions')->orderByDesc('created_at')->get();
        return response()->json(['success' => true, 'data' => $models]);
    }

    public function summary(): JsonResponse
    {
        $active = DB::table('model_versions')->where('is_active', true)->first();

        $reportPath = '/storage/models/evaluation_report.json';
        $report = file_exists($reportPath) ? json_decode((string) file_get_contents($reportPath), true) : null;

        $totalWindows = DB::table('affect_predictions')->count();
        $sessionsEvaluated = DB::table('affect_predictions')->distinct('session_id')->count('session_id');
        $avgConfidence = DB::table('affect_predictions')->avg('confidence');
        $latchedSessions = DB::table('safety_states')->where('distress_latched', true)->count();
        $totalSessions = DB::table('sessions')->count();

        $classDist = DB::table('affect_predictions')
            ->select('predicted_state', DB::raw('count(*) as count'))
            ->groupBy('predicted_state')
            ->pluck('count', 'predicted_state');

        return response()->json([
            'success' => true,
            'data' => [
                'active_model' => $active?->version ?? 'cva-mvp-0.1-baseline',
                'encoder' => $active?->encoder_name ?? 'WavLM-Base+',
                'metrics' => [
                    'arousal_mae' => $report['arousal_mae'] ?? null,
                    'valence_mae' => $report['valence_mae'] ?? null,
                    'macro_f1' => $report['macro_f1'] ?? null,
                    'matched_text_delta' => $report['matched_text_delta'] ?? null,
                    'p95_latency_ms' => $report['p95_latency_ms'] ?? null,
                    'status' => $report ? 'evaluated' : 'awaiting_annotated_eval_dataset',
                ],
                'live_telemetry' => [
                    'windows_scored' => $totalWindows,
                    'sessions_evaluated' => $sessionsEvaluated,
                    'avg_confidence' => $avgConfidence !== null ? round((float) $avgConfidence, 4) : null,
                    'distress_latch_rate' => $totalSessions > 0 ? round($latchedSessions / $totalSessions, 4) : 0,
                    'class_distribution' => $classDist,
                ],
            ],
        ]);
    }
}
