<?php

namespace App\Http\Controllers;

use App\Models\CoverLetter;
use App\Models\TrackedJob;
use App\Services\AiGateway;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use RuntimeException;

class CoverLetterController extends Controller
{
    public function __construct(private readonly AiGateway $ai) {}

    public function index(Request $request): JsonResponse
    {
        $items = $request->user()
            ->coverLetters()
            ->with('trackedJob:id,company,role')
            ->latest()
            ->paginate(20);

        return response()->json($items);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'company' => ['required', 'string', 'min:2', 'max:191'],
            'role' => ['required', 'string', 'min:2', 'max:191'],
            'type' => ['required', 'in:cover_letter,cold_email,linkedin_dm'],
            'tone' => ['required', 'in:professional,enthusiastic,concise'],
            'tracked_job_id' => ['nullable', 'integer', Rule::exists('tracked_jobs', 'id')],
            'resume_highlights' => ['nullable', 'string', 'max:10000'],
            'extra_notes' => ['nullable', 'string', 'max:3000'],
        ]);

        $trackedJobId = null;
        if (! empty($data['tracked_job_id'])) {
            $job = TrackedJob::find($data['tracked_job_id']);
            if ($job && ($job->user_id === $request->user()->id || $request->user()->isAdmin())) {
                $trackedJobId = $job->id;
            }
        }

        $formatInstructions = match ($data['type']) {
            'cold_email' => 'Write a compelling cold outreach email including a crisp Subject line.',
            'linkedin_dm' => 'Write a concise LinkedIn direct message (under 110 words) ready to send to a hiring manager or recruiter.',
            default => 'Write a tailored, ready-to-send cover letter (3-4 short paragraphs) without placeholder brackets where avoidable.',
        };

        $prompt = "{$formatInstructions}\n"
            ."Tone: {$data['tone']}.\n"
            ."Candidate Name: {$request->user()->name}.\n"
            ."Company: {$data['company']}.\n"
            ."Role: {$data['role']}.\n"
            .(! empty($data['resume_highlights']) ? "Candidate Highlights:\n{$data['resume_highlights']}\n" : '')
            .(! empty($data['extra_notes']) ? "Extra Context / Job Description:\n{$data['extra_notes']}\n" : '')
            .'Return plain text only (no markdown code fences).';

        try {
            $content = trim($this->ai->complete($prompt));
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 503);
        }

        $record = CoverLetter::create([
            'user_id' => $request->user()->id,
            'tracked_job_id' => $trackedJobId,
            'company' => $data['company'],
            'role' => $data['role'],
            'type' => $data['type'],
            'tone' => $data['tone'],
            'content' => $content,
        ]);

        return response()->json(['data' => $record->load('trackedJob:id,company,role')], 201);
    }

    public function destroy(Request $request, CoverLetter $coverLetter): JsonResponse
    {
        abort_unless($coverLetter->user_id === $request->user()->id, 403);
        $coverLetter->delete();

        return response()->json([], 204);
    }
}
