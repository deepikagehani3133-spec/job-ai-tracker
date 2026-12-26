<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class JobStatusChangedNotification extends Notification
{
    use Queueable;

    public function __construct(
        public int $jobId,
        public string $jobCompany,
        public string $oldStatus,
        public string $newStatus,
        public string $jobRole,
    ) {}

    /** Channels the notification goes to (DB + mail). */
    public function via(mixed $notifiable): array
    {
        return ['database', 'mail'];
    }

    /** Data shown in the in-app notification bell + /notifications page. */
    public function toDatabase(mixed $notifiable): array
    {
        return [
            'type'    => 'job_status_changed',
            'title'   => "{$this->jobCompany} status updated",
            'message' => "Moved from {$this->oldStatus} → {$this->newStatus} ({$this->jobRole})",
            'job_id'  => $this->jobId,
            'url'     => '/jobs',
        ];
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("Application update: {$this->jobCompany}")
            ->greeting("Hi {$notifiable->name}!")
            ->line("Your application for {$this->jobRole} at {$this->jobCompany} moved from **{$this->oldStatus}** to **{$this->newStatus}**.")
            ->action('View job', url('/jobs'))
            ->line('Good luck!');
    }
}
