<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $users = [
            ['email' => 'admin@cerebralvoice.local', 'name' => 'System Admin', 'role' => 'admin'],
            ['email' => 'supervisor@cerebralvoice.local', 'name' => 'Supervisor Demo', 'role' => 'supervisor'],
            ['email' => 'analyst@cerebralvoice.local', 'name' => 'Risk Analyst', 'role' => 'analyst'],
            ['email' => 'operator@cerebralvoice.local', 'name' => 'Collection Operator', 'role' => 'operator'],
        ];

        foreach ($users as $u) {
            DB::table('users')->updateOrInsert(
                ['email' => $u['email']],
                [
                    'name' => $u['name'],
                    'password' => Hash::make('password'),
                    'role' => $u['role'],
                    'is_active' => true,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]
            );
        }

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
