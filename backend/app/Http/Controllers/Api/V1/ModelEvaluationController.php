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
        return response()->json([
            'success' => true,
            'data' => [
                'active_model' => $active?->version ?? 'cva-mvp-0.1-baseline',
                'encoder' => $active?->encoder_name ?? 'WavLM-Base+',
                'metrics' => [
                    'arousal_mae' => null,
                    'valence_mae' => null,
                    'macro_f1' => null,
                    'matched_text_delta' => null,
                    'p95_latency_ms' => null,
                    'status' => 'awaiting_annotated_eval_dataset',
                ],
            ],
        ]);
    }
}
