<?php

namespace App\Http\Controllers;

use App\Services\AiGateway;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

class InterviewController extends Controller
{
    public function __construct(private readonly AiGateway $ai) {}

    public function generateQuestions(Request $request): JsonResponse
    {
        $data = $request->validate([
            'role' => ['required', 'string', 'min:2', 'max:120'],
        ]);

        $prompt = "Generate five concise interview questions for a {$data['role']} role. Return one question per line, without numbering or additional commentary.";

        try {
            $content = $this->ai->complete($prompt);
        } catch (RuntimeException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 503);
        }

        return response()->json([
            'result' => $content,
        ]);
    }
}
