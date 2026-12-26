import * as Sentry from "@sentry/react";

/**
 * Initializes Sentry error & performance monitoring when VITE_SENTRY_DSN is set.
 * Safe no-op in local dev without a DSN configured.
 */
export function initSentry() {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return;

  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: Number(import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE || 0.1),
  });
}
