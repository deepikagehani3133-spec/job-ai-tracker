<?php

namespace App\Notifications;

use App\Models\TrackedJob;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\BroadcastMessage;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class InterviewReminderNotification extends Notification
{
    use Queueable;

    public function __construct(public TrackedJob $job) {}

    public function via(mixed $notifiable): array
    {
        $sendEmail = (bool) ($notifiable->settings()
            ->where('key', 'email_notifications')
            ->value('value') ?? true);

        $channels = $sendEmail ? ['database', 'mail'] : ['database'];

        if (config('broadcasting.default') === 'reverb' && filled(config('broadcasting.connections.reverb.key'))) {
            $channels[] = 'broadcast';
        }

        return $channels;
    }

    public function toDatabase(mixed $notifiable): array
    {
        $when = $this->job->interview_at?->format('M d, Y g:i A') ?? 'soon';

        return [
            'type' => 'interview_reminder',
            'title' => "Upcoming interview: {$this->job->company}",
            'message' => "Reminder: {$this->job->role} interview scheduled for {$when}.",
            'job_id' => $this->job->id,
            'url' => '/jobs',
        ];
    }

    public function toBroadcast(mixed $notifiable): BroadcastMessage
    {
        return new BroadcastMessage($this->toDatabase($notifiable));
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        $when = $this->job->interview_at?->format('M d, Y g:i A') ?? 'soon';

        return (new MailMessage)
            ->subject("Interview reminder: {$this->job->company}")
            ->greeting("Hi {$notifiable->name}!")
            ->line("Your interview for {$this->job->role} at {$this->job->company} is scheduled for {$when}.")
            ->action('Open Job Tracker', config('app.frontend_url', 'http://localhost:5173').'/jobs')
            ->line('You have got this!');
    }
}
