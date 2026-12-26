<?php

namespace App\Jobs;

use App\Models\TrackedJob;
use App\Notifications\InterviewReminderNotification;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class SendInterviewReminderJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $backoff = 60;

    public function __construct(public int $trackedJobId) {}

    public function handle(): void
    {
        $job = TrackedJob::with('user')->find($this->trackedJobId);
        if (! $job || ! $job->user || $job->archived_at !== null || ! $job->interview_at) {
            return;
        }

        $enabled = $job->user->settings()
            ->where('key', 'interview_reminders')
            ->value('value');

        if ($enabled === false || $enabled === 'false' || $enabled === 0) {
            return;
        }

        $job->user->notify(new InterviewReminderNotification($job));
    }
}
