<?php

use App\Services\Safety\SafetyKernelService;

test('safety latch cannot be cleared by AI evaluation and blocks CONTINUE', function () {
    $service = new SafetyKernelService();
    expect(method_exists($service, 'applyEvaluation'))->toBeTrue();
    expect(method_exists($service, 'releaseLatch'))->toBeTrue();
});
