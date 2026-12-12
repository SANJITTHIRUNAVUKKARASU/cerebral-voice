<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class SessionUpdated implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public readonly string $sessionId,
        public readonly string $eventType,
        public readonly array $payload
    ) {}

    public function broadcastOn(): array
    {
        return [
            new Channel("sessions.{$this->sessionId}"),
            new Channel('dashboard.alerts'),
        ];
    }

    public function broadcastAs(): string
    {
        return $this->eventType;
    }
}
