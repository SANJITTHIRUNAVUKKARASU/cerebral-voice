<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        DB::table('users')->updateOrInsert(
            ['email' => 'supervisor@cerebralvoice.local'],
            [
                'name' => 'Supervisor Demo',
                'password' => Hash::make('password'),
                'role' => 'supervisor',
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]
        );

        DB::table('model_versions')->updateOrInsert(
            ['version' => 'cva-mvp-0.1-baseline'],
            [
                'encoder_name' => 'WavLM-Base+',
                'model_path' => '/storage/models/cva-mvp-0.1.onnx',
                'model_checksum' => 'baseline-sprint1',
                'configuration' => json_encode(['sample_rate' => 16000, 'window_ms' => 1000, 'hop_ms' => 500]),
                'is_active' => true,
                'created_at' => now(),
            ]
        );
    }
}
