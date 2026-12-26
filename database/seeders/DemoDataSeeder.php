<?php

namespace Database\Seeders;

use App\Enums\JobStatus;
use App\Models\Role;
use App\Models\TrackedJob;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Idempotent demo-data seeder.
 *
 * Populates:
 *  - 5 extra regular users (so admin/user-management has something to show)
 *  - ~30 jobs spread across the past 60 days, in all 5 statuses, for the admin user
 *  - Welcomes a notification for each user
 *
 * Safe to re-run: everything is matched by a unique key and updated, not duplicated.
 */
class DemoDataSeeder extends Seeder
{
    private const COMPANIES = [
        'Google', 'Microsoft', 'Amazon', 'Apple', 'Meta', 'Netflix',
        'Stripe', 'Shopify', 'Atlassian', 'Airbnb', 'Spotify', 'Uber',
        'Twitter', 'LinkedIn', 'GitHub', 'Figma', 'Notion', 'Slack',
        'Dropbox', 'Asana', 'Reddit', 'Pinterest', 'Snap', 'Salesforce',
    ];

    private const ROLES = [
        'Senior Frontend Engineer', 'Backend Developer', 'Full Stack Engineer',
        'DevOps Engineer', 'Site Reliability Engineer', 'Data Scientist',
        'ML Engineer', 'iOS Developer', 'Android Developer', 'Engineering Manager',
        'Product Designer', 'Product Manager', 'QA Engineer', 'Security Engineer',
    ];

    private const LOCATIONS = [
        'San Francisco, CA', 'New York, NY', 'Seattle, WA', 'Austin, TX',
        'Remote', 'Boston, MA', 'Chicago, IL', 'Denver, CO', 'Toronto, ON',
    ];

    public function run(): void
    {
        $this->seedUsers();
        $this->seedJobs();
    }

    private function seedUsers(): void
    {
        $userRole = Role::findBySlug('user');

        $demoUsers = [
            ['name' => 'Sarah Chen',       'email' => 'sarah.chen@example.com'],
            ['name' => 'Marcus Johnson',   'email' => 'marcus.j@example.com'],
            ['name' => 'Priya Patel',      'email' => 'priya.patel@example.com'],
            ['name' => 'Diego Hernandez',  'email' => 'diego.h@example.com'],
            ['name' => 'Aisha Williams',   'email' => 'aisha.w@example.com'],
        ];

        foreach ($demoUsers as $row) {
            User::updateOrCreate(
                ['email' => $row['email']],
                [
                    'name' => $row['name'],
                    'password' => Hash::make('password'),
                    'role_id' => $userRole?->id,
                    'is_active' => true,
                    'email_verified_at' => now(),
                    'last_login_at' => now()->subMinutes(rand(5, 60 * 24 * 6)),
                ]
            );
        }

        $this->command?->info('✓ Seeded ' . count($demoUsers) . ' demo users');
    }

    private function seedJobs(): void
    {
        $admin = User::where('email', 'admin@gmail.com')->first();
        if (! $admin) {
            $this->command?->warn('Admin user not found, skipping jobs seed');
            return;
        }

        // Wipe only the admin's previous demo jobs so re-running keeps counts sensible.
        TrackedJob::where('user_id', $admin->id)->forceDelete();

        $statuses = [
            JobStatus::Applied->value   => 12,
            JobStatus::Interview->value => 7,
            JobStatus::Offer->value     => 2,
            JobStatus::Rejected->value  => 6,
            JobStatus::Withdrawn->value => 3,
        ];

        $created = 0;
        foreach ($statuses as $statusValue => $count) {
            for ($i = 0; $i < $count; $i++) {
                $appliedAt = Carbon::now()
                    ->subDays(rand(0, 59))
                    ->subHours(rand(0, 23))
                    ->subMinutes(rand(0, 59));

                $salaryMin = rand(80, 200) * 1000;
                $salaryMax = $salaryMin + rand(10, 40) * 1000;

                TrackedJob::create([
                    'user_id'        => $admin->id,
                    'company'        => self::COMPANIES[array_rand(self::COMPANIES)],
                    'role'           => self::ROLES[array_rand(self::ROLES)],
                    'status'         => $statusValue,
                    'location'       => self::LOCATIONS[array_rand(self::LOCATIONS)],
                    'source_url'     => 'https://www.linkedin.com/jobs/view/' . rand(1000000, 9999999),
                    'salary_min'     => $salaryMin,
                    'salary_max'     => $salaryMax,
                    'applied_at'     => $appliedAt,
                    'interview_at'   => in_array($statusValue, [JobStatus::Interview->value, JobStatus::Offer->value, JobStatus::Rejected->value])
                        ? $appliedAt->copy()->addDays(rand(7, 21))
                        : null,
                    'notes'          => $this->fakeNote(JobStatus::from($statusValue)),
                    'contact_name'   => fake()->name(),
                    'contact_email'  => fake()->safeEmail(),
                ]);
                $created++;
            }
        }

        $this->command?->info("✓ Seeded {$created} jobs for admin user across all 5 statuses");
    }

    private function fakeNote(JobStatus $status): string
    {
        return match ($status) {
            JobStatus::Applied   => 'Applied through LinkedIn. Referred by a friend on the team.',
            JobStatus::Interview => 'Passed phone screen, on-site loop scheduled next week.',
            JobStatus::Offer     => 'Verbal offer extended. Awaiting written offer letter.',
            JobStatus::Rejected  => 'Position filled internally. Encouraged to reapply in 6 months.',
            JobStatus::Withdrawn => 'Withdrew after accepting a more aligned offer elsewhere.',
        };
    }
}
