<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CoverLetter extends Model
{
    protected $fillable = [
        'user_id',
        'tracked_job_id',
        'company',
        'role',
        'type',
        'tone',
        'content',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function trackedJob(): BelongsTo
    {
        return $this->belongsTo(TrackedJob::class);
    }
}
