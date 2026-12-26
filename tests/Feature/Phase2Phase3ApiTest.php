<?php

namespace Tests\Feature;

use App\Enums\JobStatus;
use App\Models\CoverLetter;
use App\Models\Permission;
use App\Models\ResumeAnalysis;
use App\Models\Role;
use App\Models\TrackedJob;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class Phase2Phase3ApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_analytics_works_and_computes_cumulative_funnel(): void
    {
        $user = User::factory()->create();
        TrackedJob::create([
            'user_id' => $user->id,
            'company' => 'Acme',
            'role' => 'Dev',
            'status' => JobStatus::Applied->value,
            'applied_at' => now()->subDays(10),
        ]);
        TrackedJob::create([
            'user_id' => $user->id,
            'company' => 'Beta',
            'role' => 'Senior Dev',
            'status' => JobStatus::Interview->value,
            'applied_at' => now()->subDays(12),
            'interview_at' => now()->addDays(2),
        ]);
        TrackedJob::create([
            'user_id' => $user->id,
            'company' => 'Gamma',
            'role' => 'Staff Dev',
            'status' => JobStatus::Offer->value,
            'applied_at' => now()->subDays(20),
            'interview_at' => now()->subDays(10),
        ]);

        Sanctum::actingAs($user);

        $this->getJson('/api/analytics')
            ->assertOk()
            ->assertJsonPath('summary.total_jobs', 3)
            ->assertJsonPath('summary.reached_interview', 2)
            ->assertJsonPath('summary.offer_jobs', 1)
            ->assertJsonPath('rates.interview_to_offer', 50)
            ->assertJsonCount(1, 'upcoming_interviews');
    }

    public function test_jobs_csv_and_ics_export(): void
    {
        $user = User::factory()->create();
        $job = TrackedJob::create([
            'user_id' => $user->id,
            'company' => 'Stripe',
            'role' => 'Engineer',
            'status' => JobStatus::Interview->value,
            'interview_at' => now()->addDays(3),
        ]);

        Sanctum::actingAs($user);

        $csv = $this->get('/api/jobs/export')->assertOk();
        $this->assertStringContainsString('text/csv', $csv->headers->get('Content-Type', ''));
        $this->assertStringContainsString('Stripe', $csv->streamedContent());

        $ics = $this->get("/api/jobs/{$job->id}/ics")->assertOk();
        $this->assertStringContainsString('text/calendar', $ics->headers->get('Content-Type', ''));
        $this->assertStringContainsString('BEGIN:VCALENDAR', $ics->getContent());
    }

    public function test_settings_and_unread_notifications_count(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->getJson('/api/settings')
            ->assertOk()
            ->assertJsonPath('data.theme', 'system');

        $this->putJson('/api/settings', ['theme' => 'dark', 'interview_reminders' => false])
            ->assertOk()
            ->assertJsonPath('data.theme', 'dark')
            ->assertJsonPath('data.interview_reminders', false);

        $this->getJson('/api/notifications/unread-count')
            ->assertOk()
            ->assertJsonPath('unread_count', 0);
    }

    public function test_ai_resume_upload_and_history_are_user_scoped(): void
    {
        $user = User::factory()->create();
        $other = User::factory()->create();
        $analysis = ResumeAnalysis::create([
            'user_id' => $user->id,
            'target_role' => 'Laravel Developer',
            'resume_text' => str_repeat('Laravel PHP MySQL ', 10),
            'score' => 82,
            'analysis' => ['summary' => 'Strong fit', 'strengths' => [], 'gaps' => [], 'recommendations' => []],
        ]);

        Sanctum::actingAs($user);

        $file = UploadedFile::fake()->createWithContent(
            'resume.txt',
            'Senior Software Engineer with 7 years of experience building Laravel APIs, React apps, and PostgreSQL systems.'
        );

        $this->postJson('/api/ai/resume-analyses/upload', ['file' => $file])
            ->assertOk()
            ->assertJsonPath('parser', 'plain');

        $this->getJson('/api/ai/resume-analyses')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        Sanctum::actingAs($other);
        $this->deleteJson("/api/ai/resume-analyses/{$analysis->id}")->assertForbidden();

        Sanctum::actingAs($user);
        $this->deleteJson("/api/ai/resume-analyses/{$analysis->id}")->assertNoContent();
    }

    public function test_cover_letter_generation_and_whisper_transcription(): void
    {
        config(['services.groq.api_key' => 'test-key']);

        Http::fake([
            'https://api.groq.com/openai/v1/chat/completions' => Http::response([
                'choices' => [['message' => ['content' => 'Dear Hiring Team, I am excited to apply.']]],
            ]),
            'https://api.groq.com/openai/v1/audio/transcriptions' => Http::response([
                'text' => 'I built scalable APIs using Laravel and React.',
            ]),
        ]);

        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $res = $this->postJson('/api/cover-letters', [
            'company' => 'Acme',
            'role' => 'Backend Engineer',
            'type' => 'cover_letter',
            'tone' => 'professional',
        ])->assertCreated();

        $this->assertDatabaseHas(CoverLetter::class, [
            'id' => $res->json('data.id'),
            'user_id' => $user->id,
        ]);

        $audio = UploadedFile::fake()->create('answer.wav', 12, 'audio/wav');
        $this->postJson('/api/ai/transcribe', ['audio' => $audio])
            ->assertOk()
            ->assertJsonPath('text', 'I built scalable APIs using Laravel and React.');
    }

    public function test_admin_permissions_endpoint_and_user_restore(): void
    {
        $adminRole = Role::create(['name' => 'Admin', 'slug' => 'admin']);
        $userRole = Role::create(['name' => 'User', 'slug' => 'user']);
        Permission::create(['name' => 'Manage jobs', 'slug' => 'jobs.manage']);

        $admin = User::factory()->create(['role_id' => $adminRole->id]);
        $member = User::factory()->create(['role_id' => $userRole->id]);

        Sanctum::actingAs($admin);

        $this->getJson('/api/permissions')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->deleteJson("/api/admin/users/{$member->id}")->assertNoContent();
        $this->assertSoftDeleted('users', ['id' => $member->id]);

        $this->postJson("/api/admin/users/{$member->id}/restore")
            ->assertOk()
            ->assertJsonPath('data.id', $member->id);
    }
}
