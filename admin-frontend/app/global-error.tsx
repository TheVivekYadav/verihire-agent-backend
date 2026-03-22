'use client';

import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
          <h2 className="mb-4 text-2xl font-bold">Something went critically wrong.</h2>
          <p className="text-muted-foreground mb-6">
            Our engineering team has been notified of this error.
          </p>
          <button
            onClick={() => reset()}
            className="rounded-md bg-stone-900 px-4 py-2 font-medium text-white transition-colors hover:bg-stone-800"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
