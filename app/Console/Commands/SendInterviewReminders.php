<?php

namespace App\Console\Commands;

use App\Models\TrackedJob;
use App\Notifications\InterviewReminderNotification;
use Illuminate\Console\Command;

class SendInterviewReminders extends Command
{
    protected $signature = 'interviews:send-reminders {--hours=24 : Lookahead window in hours}';

    protected $description = 'Send reminder notifications for upcoming scheduled interviews.';

    public function handle(): int
    {
        $hours = max(1, (int) $this->option('hours'));
        $now = now();
        $cutoff = $now->copy()->addHours($hours);

        $jobs = TrackedJob::with('user')
            ->whereNull('archived_at')
            ->whereBetween('interview_at', [$now, $cutoff])
            ->get();

        $sent = 0;

        foreach ($jobs as $job) {
            $user = $job->user;
            if (! $user) {
                continue;
            }

            $enabled = $user->settings()
                ->where('key', 'interview_reminders')
                ->value('value');

            if ($enabled === false || $enabled === 'false' || $enabled === 0) {
                continue;
            }

            $user->notify(new InterviewReminderNotification($job));
            $sent++;
        }

        $this->info("Sent {$sent} interview reminder(s).");

        return self::SUCCESS;
    }
}
