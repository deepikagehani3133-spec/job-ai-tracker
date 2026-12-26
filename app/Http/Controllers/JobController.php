<?php

namespace App\Http\Controllers;

use App\Enums\JobStatus;
use App\Http\Requests\Job\StoreJobRequest;
use App\Http\Requests\Job\UpdateJobRequest;
use App\Http\Resources\JobResource;
use App\Models\TrackedJob;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class JobController extends Controller
{
    /**
     * GET /api/jobs
     *
     * Searchable, filterable, paginated list of the caller's jobs
     * (admins see everyone's).
     */
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'string'],
            'archived' => ['nullable', 'boolean'],
            'only_archived' => ['nullable', 'boolean'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            'sort' => ['nullable', 'string', 'in:created_at,company,applied_at,interview_at'],
            'dir' => ['nullable', 'string', 'in:asc,desc'],
        ]);

        $user = $request->user();
        $isAdmin = $user->isAdmin();

        $query = TrackedJob::query()
            ->search($request->input('q'))
            ->withStatus($request->input('status'));

        if ($request->boolean('only_archived')) {
            $query->whereNotNull('archived_at');
        } elseif (! $request->boolean('archived')) {
            $query->active();
        }

        if (! $isAdmin) {
            $query->forUser($user->id);
        }

        $sort = $request->input('sort', 'created_at');
        $dir = $request->input('dir', 'desc');
        $query->orderBy($sort, $dir);

        $jobs = $query->paginate($request->integer('per_page') ?: 15);

        return JobResource::collection($jobs)->response();
    }

    /**
     * GET /api/jobs/meta
     * Returns the list of valid statuses (so the frontend
     * never hardcodes the list).
     */
    public function meta(): JsonResponse
    {
        return response()->json([
            'statuses' => JobStatus::options(),
        ]);
    }

    /**
     * POST /api/jobs
     */
    public function store(StoreJobRequest $request): JsonResponse
    {
        $this->authorize('create', TrackedJob::class);

        $data = $request->validated();
        $data['user_id'] = $request->user()->id;
        $data['status'] = $data['status'] ?? JobStatus::Applied->value;

        $job = TrackedJob::create($data);

        return (new JobResource($job))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * GET /api/jobs/{job}
     */
    public function show(TrackedJob $job): JsonResponse
    {
        $this->authorize('view', $job);

        return (new JobResource($job))->response();
    }

    /**
     * PUT /api/jobs/{job}
     */
    public function update(UpdateJobRequest $request, TrackedJob $job): JsonResponse
    {
        $this->authorize('update', $job);

        $job->update($request->validated());

        return (new JobResource($job->fresh()))->response();
    }

    /**
     * DELETE /api/jobs/{job}
     */
    public function destroy(TrackedJob $job): JsonResponse
    {
        $this->authorize('delete', $job);

        $job->delete();

        return response()->json(['message' => 'Job deleted successfully.']);
    }

    /**
     * POST /api/jobs/{job}/archive
     */
    public function archive(TrackedJob $job): JsonResponse
    {
        $this->authorize('archive', $job);

        $job->update(['archived_at' => now()]);

        return (new JobResource($job->fresh()))->response();
    }

    /**
     * POST /api/jobs/{job}/restore
     */
    public function restore(TrackedJob $job): JsonResponse
    {
        $this->authorize('update', $job);

        $job->update(['archived_at' => null]);

        return (new JobResource($job->fresh()))->response();
    }

    /**
     * POST /api/jobs/bulk-delete
     */
    public function bulkDelete(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:100'],
            'ids.*' => ['integer'],
        ]);

        $user = $request->user();
        $query = TrackedJob::query()->whereIn('id', $data['ids']);
        if ($user->role?->slug !== 'admin') {
            $query->where('user_id', $user->id);
        }
        $count = $query->count();
        $query->delete();

        return response()->json([
            'message' => "{$count} job(s) deleted.",
            'count' => $count,
        ]);
    }

    /**
     * GET /api/jobs/export
     * Stream a CSV export of the caller's tracked jobs.
     */
    public function exportCsv(Request $request): StreamedResponse
    {
        $user = $request->user();
        $query = TrackedJob::query()->orderByDesc('created_at');

        if (! $user->isAdmin()) {
            $query->forUser($user->id);
        }

        $safeCell = static function (mixed $value): string {
            $str = (string) ($value ?? '');
            if ($str !== '' && in_array($str[0], ['=', '+', '-', '@'], true)) {
                return "'".$str;
            }
            return $str;
        };

        return response()->streamDownload(function () use ($query, $safeCell) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, [
                'ID', 'Company', 'Role', 'Status', 'Location',
                'Salary Min', 'Salary Max', 'Applied At', 'Interview At',
                'Contact Name', 'Contact Email', 'Source URL', 'Notes', 'Archived At',
            ]);

            $query->chunk(200, function ($jobs) use ($handle, $safeCell) {
                foreach ($jobs as $job) {
                    fputcsv($handle, [
                        $job->id,
                        $safeCell($job->company),
                        $safeCell($job->role),
                        $safeCell($job->status?->value),
                        $safeCell($job->location),
                        $job->salary_min ?? '',
                        $job->salary_max ?? '',
                        $job->applied_at?->toDateString() ?? '',
                        $job->interview_at?->toDateTimeString() ?? '',
                        $safeCell($job->contact_name),
                        $safeCell($job->contact_email),
                        $safeCell($job->source_url),
                        $safeCell($job->notes),
                        $job->archived_at?->toDateTimeString() ?? '',
                    ]);
                }
            });

            fclose($handle);
        }, 'tracked-jobs-'.now()->format('Y-m-d').'.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * GET /api/interviews/upcoming
     * Returns upcoming scheduled interviews for the authenticated user.
     */
    public function upcomingInterviews(Request $request): JsonResponse
    {
        $jobs = TrackedJob::query()
            ->forUser($request->user()->id)
            ->active()
            ->whereNotNull('interview_at')
            ->where('interview_at', '>=', now())
            ->orderBy('interview_at')
            ->limit(20)
            ->get();

        return JobResource::collection($jobs)->response();
    }

    /**
     * GET /api/jobs/{job}/ics
     * Downloads an RFC 5545 calendar invite (.ics) for a job's interview.
     */
    public function exportIcs(TrackedJob $job): Response
    {
        $this->authorize('view', $job);

        if (! $job->interview_at) {
            return response()->json([
                'message' => 'This job does not have a scheduled interview date yet.',
            ], 422);
        }

        $escape = static fn (string $v): string => str_replace(
            ['\\', ';', ',', "\r\n", "\n"],
            ['\\\\', '\;', '\,', '\n', '\n'],
            $v
        );

        $start = $job->interview_at->copy()->utc();
        $end = $start->copy()->addHour();
        $uid = "job-{$job->id}@job-ai-tracker.local";

        $lines = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//Job AI Tracker//Interview Calendar//EN',
            'BEGIN:VEVENT',
            "UID:{$uid}",
            'DTSTAMP:'.now()->utc()->format('Ymd\THis\Z'),
            'DTSTART:'.$start->format('Ymd\THis\Z'),
            'DTEND:'.$end->format('Ymd\THis\Z'),
            'SUMMARY:'.$escape("Interview: {$job->role} @ {$job->company}"),
            'DESCRIPTION:'.$escape(trim("Role: {$job->role}\nCompany: {$job->company}\n{$job->notes}")),
            'LOCATION:'.$escape((string) ($job->location ?: $job->source_url ?: 'TBD')),
            'END:VEVENT',
            'END:VCALENDAR',
        ];

        $slug = \Illuminate\Support\Str::slug("{$job->company}-{$job->role}") ?: "job-{$job->id}";

        return response(implode("\r\n", $lines)."\r\n", 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => "attachment; filename=\"interview-{$slug}.ics\"",
        ]);
    }
}
