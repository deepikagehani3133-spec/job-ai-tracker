<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('resume_analyses')) {
            Schema::table('resume_analyses', function (Blueprint $table) {
                if (! Schema::hasColumn('resume_analyses', 'tracked_job_id')) {
                    $table->foreignId('tracked_job_id')
                        ->nullable()
                        ->after('user_id')
                        ->constrained('tracked_jobs')
                        ->nullOnDelete();
                }
                if (! Schema::hasColumn('resume_analyses', 'job_description')) {
                    $table->longText('job_description')->nullable()->after('resume_text');
                }
            });
        }

        if (! Schema::hasTable('cover_letters')) {
            Schema::create('cover_letters', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->foreignId('tracked_job_id')
                    ->nullable()
                    ->constrained('tracked_jobs')
                    ->nullOnDelete();
                $table->string('company');
                $table->string('role');
                $table->string('type')->default('cover_letter'); // cover_letter, cold_email, linkedin_dm
                $table->string('tone')->default('professional'); // professional, enthusiastic, concise
                $table->longText('content');
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('cover_letters');

        if (Schema::hasTable('resume_analyses')) {
            Schema::table('resume_analyses', function (Blueprint $table) {
                if (Schema::hasColumn('resume_analyses', 'tracked_job_id')) {
                    $table->dropConstrainedForeignId('tracked_job_id');
                }
                if (Schema::hasColumn('resume_analyses', 'job_description')) {
                    $table->dropColumn('job_description');
                }
            });
        }
    }
};
