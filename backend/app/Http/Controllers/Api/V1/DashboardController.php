<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function overview(): JsonResponse
    {
        $total = DB::table('sessions')->count();
        $flagged = DB::table('sessions')->whereIn('safety_status', ['VULNERABLE', 'HUMAN_REVIEW'])->count();
        $humanReviews = DB::table('sessions')->where('safety_status', 'HUMAN_REVIEW')->count();
        $active = DB::table('sessions')->whereIn('status', ['created', 'queued', 'processing'])->count();

        return response()->json([
            'success' => true,
            'data' => [
                'total_sessions' => $total,
                'flagged_sessions' => $flagged,
                'human_reviews' => $humanReviews,
                'active_sessions' => $active,
            ],
        ]);
    }
}
