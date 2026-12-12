<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('safety_events', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('session_id')->constrained('sessions')->cascadeOnDelete();
            $table->string('event_type'); // distress_detected | latch_set | release | fail_closed
            $table->string('previous_state');
            $table->string('new_state');
            $table->text('reason');
            $table->foreignId('prediction_id')->nullable()->constrained('affect_predictions');
            $table->jsonb('metadata')->nullable();
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('safety_events');
    }
};
