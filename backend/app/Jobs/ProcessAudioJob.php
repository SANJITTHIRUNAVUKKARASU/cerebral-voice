<?php

namespace App\Jobs;

use App\Services\Safety\SafetyKernelService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Throwable;

class ProcessAudioJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(
        public readonly string $sessionId,
        public readonly string $audioPath
    ) {}

    public function handle(SafetyKernelService $safetyKernel): void
    {
        DB::table('sessions')->where('id', $this->sessionId)->update([
            'status' => 'processing',
            'started_at' => now(),
            'updated_at' => now(),
        ]);

        $aiUrl = rtrim((string) env('AI_SERVICE_URL', 'http://ai-service:8001'), '/');

        try {
            $response = Http::timeout(60)
                ->attach('audio', file_get_contents($this->audioPath), basename($this->audioPath))
                ->post("{$aiUrl}/api/v1/audio/analyze", [
                    'session_id' => $this->sessionId,
                ]);

            if ($response->failed()) {
                throw new \RuntimeException('AI service returned HTTP ' . $response->status());
            }

            $data = $response->json();
            $predictions = $data['predictions'] ?? [];
            $modelVersionId = DB::table('model_versions')->where('is_active', true)->value('id') ?? 1;

            foreach ($predictions as $pred) {
                $predId = DB::table('affect_predictions')->insertGetId([
                    'session_id' => $this->sessionId,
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
                    sessionId: $this->sessionId,
                    newState: $pred['safety']['state'],
                    distressLatched: (bool) $pred['safety']['latched'],
                    reason: $pred['safety']['reason'] ?? 'AI window evaluation',
                    predictionId: $predId
                );
            }

            DB::table('sessions')->where('id', $this->sessionId)->update([
                'status' => 'completed',
                'ended_at' => now(),
                'updated_at' => now(),
            ]);
        } catch (Throwable $e) {
            // Fail-closed: if AI processing fails, flag session for HUMAN_REVIEW
            $safetyKernel->applyEvaluation(
                sessionId: $this->sessionId,
                newState: 'HUMAN_REVIEW',
                distressLatched: true,
                reason: 'Fail-closed: AI processing failed (' . $e->getMessage() . ')',
                eventType: 'fail_closed'
            );

            DB::table('sessions')->where('id', $this->sessionId)->update([
                'status' => 'failed',
                'ended_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }
}
