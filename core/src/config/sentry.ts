import * as Sentry from '@sentry/node';

/**
 * Initialise Sentry error monitoring.
 *
 * Call this once, as early as possible in the application bootstrap (before
 * any routes or middleware are registered), so that Sentry can instrument all
 * subsequent imports.
 *
 * Required env var:
 *   SENTRY_DSN – the DSN copied from your Sentry project settings.
 *               If omitted, Sentry is disabled (useful for local dev without
 *               a real Sentry account).
 *
 * Optional env vars:
 *   NODE_ENV        – used as the Sentry environment tag (default: "development")
 *   SENTRY_TRACES_SAMPLE_RATE – float 0-1; fraction of transactions to trace
 *                               (default: 0.1 in production, 1.0 otherwise)
 */
export const initSentry = (): void => {
    const dsn = process.env.SENTRY_DSN;

    if (!dsn) {
        console.log('⚠️  SENTRY_DSN is not set – Sentry monitoring is disabled');
        return;
    }

    const environment = process.env.NODE_ENV || 'development';
    const tracesSampleRate =
        process.env.SENTRY_TRACES_SAMPLE_RATE !== undefined
            ? parseFloat(process.env.SENTRY_TRACES_SAMPLE_RATE)
            : environment === 'production'
              ? 0.1
              : 1.0;

    Sentry.init({
        dsn,
        environment,
        tracesSampleRate,
        // Capture unhandled promise rejections and uncaught exceptions
        integrations: [
            Sentry.captureConsoleIntegration({ levels: ['error', 'warn'] }),
        ],
    });

    console.log(`✓ Sentry initialised (env: ${environment}, tracesSampleRate: ${tracesSampleRate})`);
};

export { Sentry };
