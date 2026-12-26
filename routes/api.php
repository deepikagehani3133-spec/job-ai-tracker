<?php

use App\Http\Controllers\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\AiController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CoverLetterController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\InterviewController;
use App\Http\Controllers\JobController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\SettingsController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum'])->get('/user', function (Request $request) {
    return $request->user();
});

// Public auth routes (rate-limited)
Route::middleware('throttle:10,1')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
    Route::post('/reset-password', [AuthController::class, 'resetPassword']);
});

// Protected routes
Route::middleware('auth:sanctum')->group(function () {
    // Auth management
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/logout-all', [AuthController::class, 'logoutAll']);
    Route::post('/email/verification-notification', [AuthController::class, 'sendVerificationNotification'])
        ->middleware('throttle:6,1');
    Route::get('/me', [AuthController::class, 'user']);
    Route::put('/profile', [AuthController::class, 'updateProfile']);
    Route::put('/change-password', [AuthController::class, 'changePassword']);
    Route::delete('/account', [AuthController::class, 'deleteAccount']);

    // Analytics & calendar
    Route::get('/analytics', [DashboardController::class, 'analytics']);
    Route::get('/interviews/upcoming', [JobController::class, 'upcomingInterviews']);

    // AI read/delete history
    Route::get('/ai/resume-analyses', [AiController::class, 'resumeAnalyses']);
    Route::delete('/ai/resume-analyses/{resumeAnalysis}', [AiController::class, 'deleteResumeAnalysis']);
    Route::get('/ai/answer-evaluations', [AiController::class, 'answerEvaluations']);
    Route::delete('/ai/answer-evaluations/{answerEvaluation}', [AiController::class, 'deleteAnswerEvaluation']);
    Route::get('/mock-interviews', [AiController::class, 'mockInterviews']);
    Route::delete('/mock-interviews/{mockInterview}', [AiController::class, 'deleteMockInterview']);
    Route::get('/cover-letters', [CoverLetterController::class, 'index']);
    Route::delete('/cover-letters/{coverLetter}', [CoverLetterController::class, 'destroy']);

    // AI generation (rate-limited)
    Route::middleware('throttle:20,1')->group(function () {
        Route::post('/generate-questions', [InterviewController::class, 'generateQuestions']);
        Route::post('/ai/resume-analyses', [AiController::class, 'analyzeResume']);
        Route::post('/ai/resume-analyses/upload', [AiController::class, 'extractResumeText']);
        Route::post('/ai/answer-evaluations', [AiController::class, 'evaluateAnswer']);
        Route::post('/mock-interviews', [AiController::class, 'startMockInterview']);
        Route::post('/mock-interviews/{mockInterview}/follow-up', [AiController::class, 'followUpQuestion']);
        Route::post('/mock-interviews/{mockInterview}/submit', [AiController::class, 'submitMockInterview']);
        Route::post('/cover-letters', [CoverLetterController::class, 'store']);
        Route::post('/ai/transcribe', [AiController::class, 'transcribeAudio']);
    });

    // Settings & notifications
    Route::get('/settings', [SettingsController::class, 'show']);
    Route::put('/settings', [SettingsController::class, 'update']);
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);
    Route::post('/notifications/{notification}/read', [NotificationController::class, 'markRead']);

    // Job tracking
    Route::get('/jobs/meta', [JobController::class, 'meta']);
    Route::get('/jobs/export', [JobController::class, 'exportCsv']);
    Route::post('/jobs/bulk-delete', [JobController::class, 'bulkDelete']);
    Route::get('/jobs', [JobController::class, 'index']);
    Route::post('/jobs', [JobController::class, 'store']);
    Route::get('/jobs/{job}', [JobController::class, 'show']);
    Route::get('/jobs/{job}/ics', [JobController::class, 'exportIcs']);
    Route::put('/jobs/{job}', [JobController::class, 'update']);
    Route::delete('/jobs/{job}', [JobController::class, 'destroy']);
    Route::post('/jobs/{job}/archive', [JobController::class, 'archive']);
    Route::post('/jobs/{job}/restore', [JobController::class, 'restore']);

    // Role & permission management (admin only)
    Route::middleware('admin')->get('/permissions', [RoleController::class, 'allPermissions']);
    Route::middleware('admin')->prefix('roles')->group(function () {
        Route::get('/', [RoleController::class, 'index']);
        Route::post('/', [RoleController::class, 'store']);
        Route::get('/{role}', [RoleController::class, 'show']);
        Route::put('/{role}', [RoleController::class, 'update']);
        Route::delete('/{role}', [RoleController::class, 'destroy']);
        Route::post('/{id}/restore', [RoleController::class, 'restore']);
        Route::delete('/{id}/force', [RoleController::class, 'forceDestroy']);

        Route::get('/{role}/permissions', [RoleController::class, 'permissions']);
        Route::post('/{role}/permissions', [RoleController::class, 'attachPermissions']);
        Route::delete('/{role}/permissions/{permission}', [RoleController::class, 'detachPermission']);
    });

    // Admin dashboard & user management
    Route::middleware('admin')->prefix('admin')->group(function () {
        Route::get('/dashboard', [AdminDashboardController::class, 'stats']);
        Route::get('/users', [UserController::class, 'index']);
        Route::get('/user-roles', [UserController::class, 'roles']);
        Route::put('/users/{user}', [UserController::class, 'update']);
        Route::delete('/users/{user}', [UserController::class, 'destroy']);
        Route::post('/users/{id}/restore', [UserController::class, 'restore']);
    });
});
