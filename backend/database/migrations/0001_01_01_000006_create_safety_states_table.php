<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('safety_states', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('session_id')->unique()->constrained('sessions')->cascadeOnDelete();
            $table->string('current_state')->default('NORMAL'); // NORMAL | VULNERABLE | HUMAN_REVIEW
            $table->boolean('distress_latched')->default(false);
            $table->string('latch_reason')->nullable();
            $table->timestamp('latched_at')->nullable();
            $table->foreignId('released_by')->nullable()->constrained('users');
            $table->timestamp('released_at')->nullable();
            $table->bigInteger('version')->default(1);
            $table->timestamp('updated_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('safety_states');
    }
};
