<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('recommended_actions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('session_id')->constrained('sessions')->cascadeOnDelete();
            $table->foreignUuid('safety_event_id')->constrained('safety_events');
            $table->string('action'); // CONTINUE | EMPATHISE | OFFER_RESTRUCTURING | HANDOFF
            $table->text('reason');
            $table->string('status')->default('pending'); // pending | acknowledged | completed
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('recommended_actions');
    }
};
