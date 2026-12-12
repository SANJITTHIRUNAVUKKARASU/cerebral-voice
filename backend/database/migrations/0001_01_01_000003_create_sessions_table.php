<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('sessions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('session_code')->unique();
            $table->foreignId('created_by')->constrained('users');
            $table->string('input_type'); // upload | microphone
            $table->string('language')->default('en-IN');
            $table->boolean('consent_confirmed')->default(false);
            $table->string('status')->default('created'); // created | queued | processing | completed | failed
            $table->string('safety_status')->default('NORMAL'); // NORMAL | VULNERABLE | HUMAN_REVIEW
            $table->jsonb('metadata')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('ended_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sessions');
    }
};
