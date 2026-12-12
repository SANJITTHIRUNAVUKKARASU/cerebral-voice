<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('audio_assets', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('session_id')->constrained('sessions')->cascadeOnDelete();
            $table->string('storage_path');
            $table->string('mime_type');
            $table->integer('sample_rate');
            $table->smallInteger('channels');
            $table->bigInteger('duration_ms')->nullable();
            $table->bigInteger('file_size');
            $table->timestamp('retention_until')->nullable();
            $table->timestamp('deleted_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audio_assets');
    }
};
