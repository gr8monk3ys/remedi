/**
 * The Sentry "Report a bug" form, isolated so it loads only when asked for.
 *
 * This module exists only to be `import()`ed from sentry.client.config.ts.
 * Turbopack ignores webpack's `webpackExports` hint, so a dynamic
 * `import("@sentry/nextjs")` there emitted the SDK's entire barrel — Replay
 * included — as one 104 KiB (gzip) chunk. A named static import from a small
 * module of its own is what Turbopack can tree-shake, so the async chunk holds
 * the form and nothing else.
 *
 * `autoInject: false`: Sentry's own floating "Report a Bug" pill sat over
 * the bottom-right corner of every page, on top of the cookie bar and the
 * install prompt. The only trigger now is the footer's button, which calls
 * {@link openFeedbackForm}.
 */

import { addIntegration, feedbackIntegration } from "@sentry/nextjs";

type Feedback = ReturnType<typeof feedbackIntegration>;
type FeedbackForm = Awaited<ReturnType<Feedback["createForm"]>>;

let feedback: Feedback | null = null;
let form: FeedbackForm | null = null;

/** Attach the integration once, then open a fresh form over the page. */
export async function openFeedbackForm(): Promise<void> {
  if (!feedback) {
    feedback = feedbackIntegration({
      autoInject: false,
      colorScheme: "system",
      showBranding: false,
      formTitle: "Report a bug",
      submitButtonLabel: "Send report",
      successMessageText: "Thank you for your feedback!",
    });
    addIntegration(feedback);
  }
  // A closed form stays in the DOM; replace it rather than stacking a second.
  form?.removeFromDom();
  form = await feedback.createForm();
  form.appendToDom();
  form.open();
}
