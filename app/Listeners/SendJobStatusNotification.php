<?php

namespace App\Listeners;

use App\Events\JobStatusChanged;
use App\Models\TrackedJob;
use App\Notifications\JobStatusChangedNotification;

class SendJobStatusNotification
{
    public function handle(JobStatusChanged $event): void
    {
        $job = TrackedJob::with('user')->find($event->jobId);
        if (! $job || ! $job->user) {
            return;
        }

        $job->user->notify(new JobStatusChangedNotification(
            jobId:      $job->id,
            jobCompany: $job->company,
            oldStatus:  $event->fromStatus ?? 'none',
            newStatus:  $event->toStatus,
            jobRole:    $job->role,
        ));
    }
}
