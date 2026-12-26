<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ResumeAnalysis extends Model
{
    protected $fillable = ['user_id', 'tracked_job_id', 'target_role', 'resume_text', 'job_description', 'score', 'analysis'];
    protected $hidden = ['resume_text', 'job_description'];
    protected function casts(): array { return ['analysis' => 'array']; }
    public function user(): BelongsTo { return $this->belongsTo(User::class); }
    public function trackedJob(): BelongsTo { return $this->belongsTo(TrackedJob::class); }
}
