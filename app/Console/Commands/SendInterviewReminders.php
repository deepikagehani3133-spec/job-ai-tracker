<?php

namespace App\Console\Commands;

use App\Jobs\SendInterviewReminderJob;
use App\Models\TrackedJob;
use Illuminate\Console\Command;

class SendInterviewReminders extends Command
{
    protected $signature = 'interviews:send-reminders
        {--hours=24 : Lookahead window in hours}
        {--sync : Run immediately instead of dispatching to the queue}';

    protected $description = 'Queue reminder notifications for upcoming scheduled interviews.';

    public function handle(): int
    {
        $hours = max(1, (int) $this->option('hours'));
        $sync = (bool) $this->option('sync');
        $now = now();
        $cutoff = $now->copy()->addHours($hours);

        $jobs = TrackedJob::query()
            ->whereNull('archived_at')
            ->whereBetween('interview_at', [$now, $cutoff])
            ->get(['id']);

        foreach ($jobs as $job) {
            if ($sync) {
                SendInterviewReminderJob::dispatchSync($job->id);
            } else {
                SendInterviewReminderJob::dispatch($job->id);
            }
        }

        $mode = $sync ? 'Sent' : 'Queued';
        $this->info("{$mode} {$jobs->count()} interview reminder(s).");

        return self::SUCCESS;
    }
}
