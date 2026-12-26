# Job AI Tracker

Full-stack AI-powered job application tracker built with **Laravel 12** (Sanctum, Reverb, Groq AI) and **React 19** (Vite 8, Tailwind CSS v4, TanStack Query, React Hook Form + Zod, `@dnd-kit/core`, Recharts).

## Features
- **Job Tracking:** Searchable/filterable table & drag-and-drop Kanban pipeline (`@dnd-kit/core`), status transition state machine, archive/restore, CSV export, and detail modal with AI shortcuts.
- **Analytics & Calendar:** DB-agnostic analytics dashboard (funnel math, 30-day trend, status distribution, 6-month volume), upcoming interviews widget, RFC 5545 `.ics` invites, and queued daily interview reminders.
- **AI Suite (Groq):**
  - **Resume Analyzer:** `.pdf` (`smalot/pdfparser`), `.docx`/`.doc` (`phpoffice/phpword`), `.txt`/`.md` uploads, Resume vs. Job Description matching, keyword chips, and saved history.
  - **Cover Letter & Outreach:** Cover letters, cold emails, and LinkedIn DMs linked to tracked jobs.
  - **Answer Evaluator & Mock Interviews:** Structured JSON evaluation, live follow-up probing, **Groq Whisper audio transcription** (`POST /api/ai/transcribe`), Web Speech live dictation, and question read-aloud.
- **Realtime Notifications:** Laravel Reverb + Echo private channel `App.Models.User.{id}` with graceful fallback to HTTP polling.
- **Auth, Settings & Admin RBAC:** Sanctum Bearer tokens, API forgot/reset password, per-user notification settings, role/permission management, and user soft-delete/restore.
- **Browser Extension:** Unpacked Chrome MV3 clipper in `browser-extension/`.
- **Observability & Quality:** Optional Sentry SDKs (`SENTRY_LARAVEL_DSN` / `VITE_SENTRY_DSN`), PHPUnit feature tests, Vitest + React Testing Library, Playwright smoke config, gradual TypeScript (`npm run typecheck`), and GitHub Actions CI.

## Quick Start

### 1. Backend (Laravel API)
```bash
composer install
cp .env.example .env
php artisan key:generate
# Configure DB_* (MySQL/PostgreSQL/SQLite), GROQ_API_KEY, and optional REVERB_* / SENTRY_LARAVEL_DSN
php artisan migrate --seed
php artisan serve
```

Optional background services:
```bash
php artisan queue:listen --tries=3   # Queued reminders & jobs
php artisan reverb:start             # Realtime WebSocket server
php artisan schedule:work            # Daily interview reminders (08:00)
docker compose up -d                 # Optional local PostgreSQL 16 + Redis 7
```

### 2. Frontend (React SPA)
```bash
cd frontend
npm install
npm run dev
```

Optional `frontend/.env`:
```env
VITE_API_URL=http://127.0.0.1:8000/api
VITE_REVERB_APP_KEY=
VITE_REVERB_HOST=127.0.0.1
VITE_REVERB_PORT=8080
VITE_REVERB_SCHEME=http
VITE_SENTRY_DSN=
```

### 3. Tests & Checks
```bash
# Backend
php artisan test

# Frontend
cd frontend
npm run typecheck
npm run lint
npm run test
npm run build
npx playwright test   # after: npx playwright install chromium
```

### 4. Chrome Extension
Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select `browser-extension/`.
