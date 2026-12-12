<?php

namespace App\Services\AI;

use Firebase\JWT\JWT;

class StreamTokenService
{
    public function issueForSession(string $sessionId, int $userId): string
    {
        $secret = (string) env('STREAM_TOKEN_SECRET', 'dev_stream_token_secret_change_in_prod_32chars');
        $ttl = (int) env('STREAM_TOKEN_TTL_SECONDS', 300);
        $now = time();

        $payload = [
            'iss' => 'cerebral-voice-laravel',
            'sub' => (string) $userId,
            'session_id' => $sessionId,
            'iat' => $now,
            'exp' => $now + $ttl,
        ];

        return JWT::encode($payload, $secret, 'HS256');
    }
}
