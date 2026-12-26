<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\BroadcastMessage;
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

    /** Channels the notification goes to (DB + mail + optional Reverb broadcast). */
    public function via(mixed $notifiable): array
    {
        $channels = ['database', 'mail'];

        if (config('broadcasting.default') === 'reverb' && filled(config('broadcasting.connections.reverb.key'))) {
            $channels[] = 'broadcast';
        }

        return $channels;
    }

    /** Data shown in the in-app notification bell + /notifications page. */
    public function toDatabase(mixed $notifiable): array
    {
        return [
            'type' => 'job_status_changed',
            'title' => "{$this->jobCompany} status updated",
            'message' => "Moved from {$this->oldStatus} → {$this->newStatus} ({$this->jobRole})",
            'job_id' => $this->jobId,
            'url' => '/jobs',
        ];
    }

    public function toBroadcast(mixed $notifiable): BroadcastMessage
    {
        return new BroadcastMessage($this->toDatabase($notifiable));
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("Application update: {$this->jobCompany}")
            ->greeting("Hi {$notifiable->name}!")
            ->line("Your application for {$this->jobRole} at {$this->jobCompany} moved from **{$this->oldStatus}** to **{$this->newStatus}**.")
            ->action('View job', config('app.frontend_url', 'http://localhost:5173').'/jobs')
            ->line('Good luck!');
    }
}
