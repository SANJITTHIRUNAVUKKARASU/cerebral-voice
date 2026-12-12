<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('affect_predictions', function (Blueprint $table) {
            $table->id();
            $table->foreignUuid('session_id')->constrained('sessions')->cascadeOnDelete();
            $table->foreignId('model_version_id')->constrained('model_versions');
            $table->bigInteger('window_start_ms');
            $table->bigInteger('window_end_ms');
            $table->decimal('arousal', 5, 4);
            $table->decimal('valence', 5, 4);
            $table->string('predicted_state');
            $table->decimal('confidence', 5, 4);
            $table->jsonb('probabilities');
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['session_id', 'model_version_id', 'window_start_ms'], 'uq_session_model_window');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('affect_predictions');
    }
};
