<?php

namespace App\Http\Controllers;

use App\Models\AnswerEvaluation;
use App\Models\MockInterview;
use App\Models\ResumeAnalysis;
use App\Models\TrackedJob;
use App\Services\AiGateway;
use App\Services\ResumeParser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use RuntimeException;

class AiController extends Controller
{
    public function __construct(
        private readonly AiGateway $ai,
        private readonly ResumeParser $parser,
    ) {}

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
            ."Return a JSON object with keys: score (integer 0-100), summary (string), "
            ."strengths (string array), gaps (string array), recommendations (string array), "
            ."and keyword_matches (string array).\n"
            ."Resume:\n{$data['resume_text']}";

        try {
            $analysis = $this->ai->json($prompt, ['score', 'summary', 'strengths', 'gaps', 'recommendations']);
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
            'file' => ['required', 'file', 'max:5120', 'mimes:txt,md,doc,docx,pdf'],
        ]);

        $file = $request->file('file');
        $ext = strtolower($file->getClientOriginalExtension());

        try {
            $text = $this->parser->parse($file->getRealPath(), $ext);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        if (mb_strlen($text) < 40) {
            return response()->json([
                'message' => $ext === 'pdf'
                    ? 'Could not extract readable text from this PDF (it may be scanned/image-only). Please upload a text-based PDF/DOCX or paste your resume text.'
                    : 'Could not extract enough readable text from the uploaded file.',
            ], 422);
        }

        return response()->json([
            'text' => mb_substr($text, 0, 50000),
            'filename' => $file->getClientOriginalName(),
            'characters' => mb_strlen($text),
            'parser' => $ext === 'pdf' ? 'smalot/pdfparser' : ($ext === 'txt' || $ext === 'md' ? 'plain' : 'phpoffice/phpword'),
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
                "Evaluate this interview answer. Return a JSON object with keys: score (integer 0-100), "
                ."summary (string), strengths (string array), improvements (string array), and improved_answer (string). "
                ."Question: {$data['question']} Answer: {$data['answer']}",
                ['score', 'summary', 'strengths', 'improvements']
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
                .'Return a JSON object: {"questions":[five concise interview questions]}.',
                ['questions']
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
                ."Given the question and their answer, return a JSON object: "
                .'{"follow_up":"one sharp concise follow-up question","hint":"brief one-sentence tip"}. '
                ."Question: {$data['question']} Answer: {$data['answer']}",
                ['follow_up']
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
                'Evaluate this mock interview. Return a JSON object with keys: overall_score (0-100), summary, '
                .'strengths (string array), improvements (string array), and improved_answer (string). '
                .'Questions: '.json_encode($mockInterview->questions)
                .' Answers: '.json_encode($data['answers']),
                ['overall_score', 'summary', 'strengths', 'improvements']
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

    // --- Voice AI Transcription (Groq Whisper) ------------------------------

    public function transcribeAudio(Request $request): JsonResponse
    {
        $request->validate([
            'audio' => ['required', 'file', 'max:15360', 'mimes:webm,mp3,wav,m4a,ogg,mp4,mpeg,flac'],
        ]);

        $file = $request->file('audio');

        try {
            $transcript = $this->ai->transcribe(
                $file->getRealPath(),
                $file->getClientOriginalName() ?: 'recording.webm'
            );
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 503);
        }

        return response()->json([
            'text' => $transcript,
            'model' => config('services.groq.whisper_model', 'whisper-large-v3-turbo'),
        ]);
    }
}
