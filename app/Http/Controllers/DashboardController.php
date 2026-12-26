<?php

namespace App\Http\Controllers;

use App\Enums\JobStatus;
use App\Models\TrackedJob;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Carbon;

class DashboardController extends Controller
{
    /**
     * Get analytics data for the authenticated user's dashboard.
     * Implemented using Carbon/collections so queries work identically on
     * SQLite, MySQL, and PostgreSQL.
     */
    public function analytics(): JsonResponse
    {
        $userId = auth()->id();
        $now = Carbon::now();
        $thirtyDaysAgo = $now->copy()->subDays(29)->startOfDay();
        $sixMonthsAgo = $now->copy()->subMonths(5)->startOfMonth();

        $jobs = TrackedJob::where('user_id', $userId)->get([
            'company',
            'role',
            'status',
            'applied_at',
            'interview_at',
            'created_at',
        ]);

        // Basic counts
        $totalJobs = $jobs->count();
        $appliedJobs = $jobs->where('status', JobStatus::Applied)->count();
        $interviewJobs = $jobs->where('status', JobStatus::Interview)->count();
        $offerJobs = $jobs->where('status', JobStatus::Offer)->count();
        $rejectedJobs = $jobs->where('status', JobStatus::Rejected)->count();
        $withdrawnJobs = $jobs->where('status', JobStatus::Withdrawn)->count();

        // Cumulative funnel counts: a job reached interview if it is currently
        // Interview/Offer or has an interview_at timestamp recorded.
        $reachedInterview = $jobs->filter(function (TrackedJob $job) {
            return in_array($job->status, [JobStatus::Interview, JobStatus::Offer], true)
                || $job->interview_at !== null;
        })->count();

        // Application trends (last 30 days)
        $applicationTrend = $jobs
            ->filter(fn (TrackedJob $job) => $job->created_at && $job->created_at->gte($thirtyDaysAgo))
            ->groupBy(fn (TrackedJob $job) => $job->created_at->toDateString())
            ->map(fn ($group) => $group->count());

        $filledTrend = [];
        for ($i = 29; $i >= 0; $i--) {
            $date = $now->copy()->subDays($i)->toDateString();
            $filledTrend[$date] = (int) ($applicationTrend[$date] ?? 0);
        }

        // Status distribution for pie chart
        $statusDistribution = $jobs
            ->groupBy(fn (TrackedJob $job) => $job->status?->label() ?? 'Unknown')
            ->map(fn ($group) => $group->count());

        // Average days between application and interview
        $dayDiffs = $jobs
            ->filter(fn (TrackedJob $job) => $job->applied_at && $job->interview_at)
            ->map(fn (TrackedJob $job) => max(0, $job->applied_at->diffInDays($job->interview_at, false)))
            ->filter(fn ($days) => $days >= 0);

        $avgDaysToInterview = $dayDiffs->isNotEmpty()
            ? round($dayDiffs->avg(), 1)
            : null;

        // Conversion rates based on total / cumulative funnel counts
        $applicationToInterviewRate = $totalJobs > 0
            ? round(($reachedInterview / $totalJobs) * 100, 1)
            : 0;

        $interviewToOfferRate = $reachedInterview > 0
            ? round(($offerJobs / $reachedInterview) * 100, 1)
            : 0;

        $applicationToOfferRate = $totalJobs > 0
            ? round(($offerJobs / $totalJobs) * 100, 1)
            : 0;

        // Recent activity (last 10 applications)
        $recentActivity = $jobs
            ->sortByDesc('created_at')
            ->take(10)
            ->values()
            ->map(fn (TrackedJob $job) => [
                'company' => $job->company,
                'role' => $job->role,
                'status' => $job->status?->label() ?? 'Unknown',
                'date' => $job->created_at?->format('M d, Y'),
            ]);

        // Monthly application volume (last 6 months, continuous)
        $monthlyCounts = $jobs
            ->filter(fn (TrackedJob $job) => $job->created_at && $job->created_at->gte($sixMonthsAgo))
            ->groupBy(fn (TrackedJob $job) => $job->created_at->format('Y-m'))
            ->map(fn ($group) => $group->count());

        $monthlyVolume = [];
        for ($i = 5; $i >= 0; $i--) {
            $month = $now->copy()->subMonths($i)->format('Y-m');
            $monthlyVolume[$month] = (int) ($monthlyCounts[$month] ?? 0);
        }

        // Upcoming scheduled interviews (next 5)
        $upcomingInterviews = TrackedJob::where('user_id', $userId)
            ->active()
            ->whereNotNull('interview_at')
            ->where('interview_at', '>=', $now)
            ->orderBy('interview_at')
            ->limit(5)
            ->get(['id', 'company', 'role', 'location', 'interview_at'])
            ->map(fn (TrackedJob $job) => [
                'id' => $job->id,
                'company' => $job->company,
                'role' => $job->role,
                'location' => $job->location,
                'interview_at' => $job->interview_at?->toISOString(),
            ]);

        return response()->json([
            'summary' => [
                'total_jobs' => $totalJobs,
                'applied_jobs' => $appliedJobs,
                'interview_jobs' => $interviewJobs,
                'reached_interview' => $reachedInterview,
                'offer_jobs' => $offerJobs,
                'rejected_jobs' => $rejectedJobs,
                'withdrawn_jobs' => $withdrawnJobs,
            ],
            'rates' => [
                'application_to_interview' => $applicationToInterviewRate,
                'interview_to_offer' => $interviewToOfferRate,
                'application_to_offer' => $applicationToOfferRate,
                'avg_days_to_interview' => $avgDaysToInterview,
            ],
            'trends' => [
                'daily_applications' => $filledTrend,
                'monthly_volume' => $monthlyVolume,
            ],
            'distribution' => [
                'status' => $statusDistribution,
            ],
            'recent_activity' => $recentActivity,
            'upcoming_interviews' => $upcomingInterviews,
        ]);
    }
}
