"use client";

import { loadSentry } from "@/lib/sentry-client";
import { sentryEnabled } from "@/lib/sentry-gate";

/**
 * The footer's "Report a bug" link, the only way to open Sentry's feedback
 * form. It used to be a floating pill pinned over every page.
 *
 * Rendered only where Sentry reports at all (deployed environments, see
 * lib/sentry-gate.ts): elsewhere a report would go nowhere.
 */
export function ReportIssueButton() {
  if (!sentryEnabled(process.env.NEXT_PUBLIC_SENTRY_DSN)) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => {
        // A failed load only means no form: reporting it would need Sentry.
        void loadSentry()
          ?.then((sentry) => sentry.openFeedbackForm())
          .catch(() => undefined);
      }}
      className="text-left underline decoration-border-strong underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground"
    >
      Report a bug
    </button>
  );
}
