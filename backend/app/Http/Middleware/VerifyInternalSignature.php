<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class VerifyInternalSignature
{
    public function handle(Request $request, Closure $next): Response
    {
        $secret = (string) env('INTERNAL_API_SECRET', 'dev_internal_api_secret_change_in_prod_32chars');
        $signature = (string) $request->header('X-Internal-Signature', '');
        $expected = hash_hmac('sha256', $request->getContent(), $secret);

        if (!hash_equals($expected, $signature)) {
            return response()->json(['success' => false, 'message' => 'Invalid internal signature'], 401);
        }

        return $next($request);
    }
}
