"use client";

import { captureException } from "@/lib/sentry-client";
import { useEffect } from "react";
import Link from "next/link";

export default function RemedyError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    captureException(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center py-20 px-4">
      <div className="max-w-md text-center">
        <h2 className="text-3xl font-extrabold leading-none text-foreground mb-3">
          Failed to load remedy details
        </h2>
        <p className="text-muted-foreground mb-6">
          Something went wrong on our side, so we could not load this remedy. It
          has not been removed — please try again.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={reset}
            className="px-6 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg transition-colors"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="px-6 py-2 bg-muted hover:bg-muted/80 text-foreground rounded-lg transition-colors text-center"
          >
            Search Remedies
          </Link>
        </div>
        {error.digest && (
          <p className="mt-6 text-xs text-muted-foreground">
            Error ID: {error.digest}
          </p>
        )}
        {process.env.NODE_ENV === "development" && (
          <details className="mt-6 text-left">
            <summary className="cursor-pointer text-sm text-muted-foreground">
              Error Details
            </summary>
            <pre className="mt-2 p-4 bg-muted rounded text-xs overflow-auto">
              {error.message}
              {"\n\n"}
              {error.stack}
            </pre>
          </details>
        )}
      </div>
    </div>
  );
}
