<?php

namespace App\Http\Controllers;

use App\Models\AnswerEvaluation;
use App\Models\MockInterview;
use App\Models\ResumeAnalysis;
use App\Models\TrackedJob;
use App\Services\AiGateway;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use RuntimeException;
use ZipArchive;

class AiController extends Controller
{
    public function __construct(private readonly AiGateway $ai) {}

    // --- Resume Analyses ----------------------------------------------------

    public function resumeAnalyses(Request $request): JsonResponse
    {
        $items = $request->user()
            ->resumeAnalyses()
            ->with('trackedJob:id,company,role')
            ->latest()
            ->paginate(20);

        return response()->json($items);
    }

    public function analyzeResume(Request $request): JsonResponse
    {
        $data = $request->validate([
            'resume_text' => ['required', 'string', 'min:80', 'max:50000'],
            'target_role' => ['nullable', 'string', 'max:120'],
            'job_description' => ['nullable', 'string', 'max:20000'],
            'tracked_job_id' => ['nullable', 'integer', Rule::exists('tracked_jobs', 'id')],
        ]);

        $jobContext = '';
        $trackedJobId = null;

        if (! empty($data['tracked_job_id'])) {
            $job = TrackedJob::find($data['tracked_job_id']);
            if ($job && ($job->user_id === $request->user()->id || $request->user()->isAdmin())) {
                $trackedJobId = $job->id;
                $data['target_role'] = $data['target_role'] ?: $job->role;
                $jobContext .= "Tracked Job: {$job->role} at {$job->company}.\n";
                if ($job->notes) {
                    $jobContext .= "Job Notes: {$job->notes}\n";
                }
            }
        }

        if (! empty($data['job_description'])) {
            $jobContext .= "Job Description:\n{$data['job_description']}\n";
        }

        $targetRole = $data['target_role'] ?? 'the target role';
        $prompt = "Analyze this resume for '{$targetRole}'. {$jobContext}"
            ."Return JSON only with integer score (0-100), summary, strengths (array), gaps (array), "
            ."recommendations (array), and keyword_matches (array of matched skills/keywords).\n"
            ."Resume:\n{$data['resume_text']}";

        try {
            $analysis = $this->ai->json($prompt);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 503);
        }

        $record = ResumeAnalysis::create([
            'user_id' => $request->user()->id,
            'tracked_job_id' => $trackedJobId,
            'target_role' => $data['target_role'] ?? null,
            'resume_text' => $data['resume_text'],
            'job_description' => $data['job_description'] ?? null,
            'score' => min(100, max(0, (int) ($analysis['score'] ?? 0))),
            'analysis' => $analysis,
        ]);

        return response()->json(['data' => $record->load('trackedJob:id,company,role')], 201);
    }

    public function extractResumeText(Request $request): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'max:5120', 'mimes:txt,md,docx,pdf'],
        ]);

        $file = $request->file('file');
        $ext = strtolower($file->getClientOriginalExtension());
        $path = $file->getRealPath();

        $text = match ($ext) {
            'txt', 'md' => (string) file_get_contents($path),
            'docx' => $this->extractDocxText($path),
            'pdf' => $this->extractSimplePdfText($path),
            default => '',
        };

        $text = trim(preg_replace('/[ \t]+/', ' ', $text) ?? $text);

        if (mb_strlen($text) < 40) {
            return response()->json([
                'message' => $ext === 'pdf'
                    ? 'Could not extract readable text from this PDF (it may be scanned or compressed). Please upload a .docx/.txt file or paste your resume text directly.'
                    : 'Could not extract enough readable text from the uploaded file.',
            ], 422);
        }

        return response()->json([
            'text' => mb_substr($text, 0, 50000),
            'filename' => $file->getClientOriginalName(),
            'characters' => mb_strlen($text),
        ]);
    }

    public function deleteResumeAnalysis(Request $request, ResumeAnalysis $resumeAnalysis): JsonResponse
    {
        abort_unless($resumeAnalysis->user_id === $request->user()->id, 403);
        $resumeAnalysis->delete();

        return response()->json([], 204);
    }

    // --- Answer Evaluations -------------------------------------------------

    public function answerEvaluations(Request $request): JsonResponse
    {
        $items = $request->user()
            ->answerEvaluations()
            ->latest()
            ->paginate(20);

        return response()->json($items);
    }

    public function evaluateAnswer(Request $request): JsonResponse
    {
        $data = $request->validate([
            'question' => ['required', 'string', 'max:3000'],
            'answer' => ['required', 'string', 'min:20', 'max:20000'],
        ]);

        try {
            $feedback = $this->ai->json(
                "Evaluate this interview answer. Return JSON only with integer score (0-100), summary, "
                ."strengths (array), improvements (array), and improved_answer. "
                ."Question: {$data['question']} Answer: {$data['answer']}"
            );
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 503);
        }

        $record = AnswerEvaluation::create([
            'user_id' => $request->user()->id,
            'question' => $data['question'],
            'answer' => $data['answer'],
            'score' => min(100, max(0, (int) ($feedback['score'] ?? 0))),
            'feedback' => $feedback,
        ]);

        return response()->json(['data' => $record], 201);
    }

    public function deleteAnswerEvaluation(Request $request, AnswerEvaluation $answerEvaluation): JsonResponse
    {
        abort_unless($answerEvaluation->user_id === $request->user()->id, 403);
        $answerEvaluation->delete();

        return response()->json([], 204);
    }

    // --- Mock Interviews ----------------------------------------------------

    public function mockInterviews(Request $request): JsonResponse
    {
        $items = $request->user()
            ->mockInterviews()
            ->latest()
            ->paginate(20);

        return response()->json($items);
    }

    public function startMockInterview(Request $request): JsonResponse
    {
        $data = $request->validate([
            'target_role' => ['required', 'string', 'max:120'],
            'difficulty' => ['required', 'in:easy,medium,hard'],
        ]);

        try {
            $result = $this->ai->json(
                "Create a {$data['difficulty']} mock interview for a {$data['target_role']}. "
                .'Return JSON only: {"questions":[five concise questions]}.'
            );
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 503);
        }

        $questions = array_values(array_filter($result['questions'] ?? [], 'is_string'));
        if (count($questions) < 3) {
            return response()->json(['message' => 'AI returned insufficient interview questions.'], 502);
        }

        $interview = MockInterview::create([
            'user_id' => $request->user()->id,
            'target_role' => $data['target_role'],
            'difficulty' => $data['difficulty'],
            'questions' => $questions,
        ]);

        return response()->json(['data' => $interview], 201);
    }

    public function followUpQuestion(Request $request, MockInterview $mockInterview): JsonResponse
    {
        abort_unless($mockInterview->user_id === $request->user()->id, 403);

        $data = $request->validate([
            'question' => ['required', 'string', 'max:3000'],
            'answer' => ['required', 'string', 'min:10', 'max:10000'],
        ]);

        try {
            $result = $this->ai->json(
                "You are interviewing a candidate for '{$mockInterview->target_role}' ({$mockInterview->difficulty}). "
                ."Given the question and their answer, return JSON only: "
                .'{"follow_up":"one sharp concise follow-up question","hint":"brief one-sentence tip"}. '
                ."Question: {$data['question']} Answer: {$data['answer']}"
            );
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 503);
        }

        return response()->json(['data' => $result]);
    }

    public function submitMockInterview(Request $request, MockInterview $mockInterview): JsonResponse
    {
        abort_unless($mockInterview->user_id === $request->user()->id, 403);

        $data = $request->validate([
            'answers' => ['required', 'array', 'min:1', 'max:10'],
            'answers.*' => ['required', 'string', 'max:10000'],
        ]);

        try {
            $evaluation = $this->ai->json(
                'Evaluate this mock interview. Return JSON only with overall_score (0-100), summary, '
                .'strengths (array), improvements (array), and improved_answer. '
                .'Questions: '.json_encode($mockInterview->questions)
                .' Answers: '.json_encode($data['answers'])
            );
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 503);
        }

        $mockInterview->update([
            'answers' => $data['answers'],
            'evaluation' => $evaluation,
            'status' => 'completed',
            'completed_at' => now(),
        ]);

        return response()->json(['data' => $mockInterview->fresh()]);
    }

    public function deleteMockInterview(Request $request, MockInterview $mockInterview): JsonResponse
    {
        abort_unless($mockInterview->user_id === $request->user()->id, 403);
        $mockInterview->delete();

        return response()->json([], 204);
    }

    // --- File Text Helpers --------------------------------------------------

    private function extractDocxText(string $path): string
    {
        if (! class_exists(ZipArchive::class)) {
            return '';
        }

        $zip = new ZipArchive;
        if ($zip->open($path) !== true) {
            return '';
        }

        $xml = $zip->getFromName('word/document.xml');
        $zip->close();

        if (! is_string($xml) || $xml === '') {
            return '';
        }

        $xml = str_replace(['</w:p>', '</w:tr>'], "\n", $xml);
        return html_entity_decode(strip_tags($xml), ENT_QUOTES | ENT_XML1, 'UTF-8');
    }

    private function extractSimplePdfText(string $path): string
    {
        $raw = @file_get_contents($path);
        if (! is_string($raw) || $raw === '') {
            return '';
        }

        $chunks = [];
        if (preg_match_all('/\(([^()]{3,})\)\s*Tj/s', $raw, $matches)) {
            $chunks = array_merge($chunks, $matches[1]);
        }

        if (preg_match_all('/stream\r?\n(.*?)\r?\nendstream/s', $raw, $streams)) {
            foreach ($streams[1] as $stream) {
                $decoded = @gzuncompress($stream);
                if (is_string($decoded) && preg_match_all('/\(([^()]{2,})\)\s*Tj/s', $decoded, $m)) {
                    $chunks = array_merge($chunks, $m[1]);
                }
            }
        }

        $text = implode(' ', $chunks);
        $text = preg_replace('/[^\P{C}\n\r\t]+/u', ' ', $text) ?? $text;
        return trim($text);
    }
}
