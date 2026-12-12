<?php

namespace App\Services\Audit;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AuditLogService
{
    public function record(
        ?int $userId,
        ?string $sessionId,
        string $action,
        string $entityType,
        string $entityId,
        array $metadata = [],
        ?string $ipAddress = null
    ): void {
        DB::table('audit_logs')->insert([
            'id' => (string) Str::uuid(),
            'user_id' => $userId,
            'session_id' => $sessionId,
            'action' => $action,
            'entity_type' => $entityType,
            'entity_id' => $entityId,
            'metadata' => json_encode($metadata),
            'ip_address' => $ipAddress,
            'created_at' => now(),
        ]);
    }
}
