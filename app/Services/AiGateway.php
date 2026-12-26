<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class AiGateway
{
    public function complete(string $prompt, bool $jsonMode = false): string
    {
        $key = config('services.groq.api_key');
        if (blank($key)) {
            throw new RuntimeException('AI features are not configured.');
        }

        $payload = [
            'model' => config('services.groq.model'),
            'messages' => [
                [
                    'role' => 'system',
                    'content' => $jsonMode
                        ? 'You are a precise career coaching assistant. Always respond with a single valid JSON object matching the requested keys.'
                        : 'You are a helpful, concise career coaching assistant.',
                ],
                [
                    'role' => 'user',
                    'content' => $prompt,
                ],
            ],
            'temperature' => 0.2,
        ];

        // Use Groq native structured JSON output mode when structured data is requested.
        if ($jsonMode) {
            $payload['response_format'] = ['type' => 'json_object'];
        }

        try {
            $response = Http::acceptJson()
                ->timeout(30)
                ->retry(2, 250, throw: false)
                ->withToken($key)
                ->post('https://api.groq.com/openai/v1/chat/completions', $payload);
        } catch (ConnectionException) {
            throw new RuntimeException('AI service is unavailable.');
        }

        $content = $response->json('choices.0.message.content');
        if ($response->failed() || ! is_string($content) || blank($content)) {
            throw new RuntimeException('AI service is unavailable.');
        }

        return $content;
    }

    /**
     * Requests a native JSON object from Groq and validates required top-level keys.
     *
     * @param  list<string>  $requiredKeys
     * @return array<string, mixed>
     */
    public function json(string $prompt, array $requiredKeys = []): array
    {
        $content = trim($this->complete($prompt, jsonMode: true));
        $decoded = json_decode($content, true);

        if (! is_array($decoded)) {
            // Secondary safety cleanup in case a non-Groq proxy wraps JSON in fences.
            $stripped = preg_replace('/^```(?:json)?\s*|\s*```$/i', '', $content) ?? $content;
            $decoded = json_decode(trim($stripped), true);
        }

        if (! is_array($decoded)) {
            throw new RuntimeException('AI returned an invalid structured response.');
        }

        foreach ($requiredKeys as $key) {
            if (! array_key_exists($key, $decoded)) {
                throw new RuntimeException("AI response was missing expected field '{$key}'.");
            }
        }

        return $decoded;
    }

    /**
     * Transcribes an audio file using Groq Whisper (OpenAI-compatible endpoint).
     */
    public function transcribe(string $filePath, string $filename): string
    {
        $key = config('services.groq.api_key');
        if (blank($key)) {
            throw new RuntimeException('Voice AI transcription is not configured.');
        }

        $stream = @fopen($filePath, 'r');
        if (! is_resource($stream)) {
            throw new RuntimeException('Could not read uploaded audio file.');
        }

        try {
            $response = Http::acceptJson()
                ->timeout(45)
                ->withToken($key)
                ->attach('file', $stream, $filename)
                ->post('https://api.groq.com/openai/v1/audio/transcriptions', [
                    'model' => config('services.groq.whisper_model', 'whisper-large-v3-turbo'),
                    'response_format' => 'json',
                ]);
        } catch (ConnectionException) {
            throw new RuntimeException('Voice transcription service is unavailable.');
        } finally {
            if (is_resource($stream)) {
                fclose($stream);
            }
        }

        $text = $response->json('text');
        if ($response->failed() || ! is_string($text)) {
            throw new RuntimeException('Voice transcription failed.');
        }

        return trim($text);
    }
}
