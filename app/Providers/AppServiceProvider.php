<?php

namespace App\Providers;

use App\Events\JobStatusChanged;
use App\Listeners\SendJobStatusNotification;
use App\Models\Role;
use App\Models\TrackedJob;
use App\Models\User;
use App\Policies\JobPolicy;
use App\Policies\RolePolicy;
use App\Policies\UserPolicy;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // The policy class names intentionally omit the model prefix, so
        // register them explicitly instead of relying on convention-based
        // policy discovery.
        Gate::policy(TrackedJob::class, JobPolicy::class);
        Gate::policy(Role::class, RolePolicy::class);
        Gate::policy(User::class, UserPolicy::class);

        // Domain events → listeners
        Event::listen(JobStatusChanged::class, [SendJobStatusNotification::class, 'handle']);

        // Authorize private WebSocket channels with Sanctum Bearer tokens.
        Broadcast::routes(['prefix' => 'api', 'middleware' => ['auth:sanctum']]);

        ResetPassword::createUrlUsing(function (object $notifiable, string $token) {
            return config('app.frontend_url')."/password-reset/$token?email={$notifiable->getEmailForPasswordReset()}";
        });
    }
}
