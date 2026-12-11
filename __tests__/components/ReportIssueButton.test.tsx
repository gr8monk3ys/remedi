/**
 * "Report a bug" lives in the footer now, not in a pill over every page.
 *
 * Sentry's own floating trigger is turned off (autoInject: false), so this
 * button is the only way to open the feedback form, and it must not appear
 * where Sentry does not report.
 */

import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const sentry = vi.hoisted(() => ({ openFeedbackForm: vi.fn() }));

vi.mock("@/lib/sentry-client", () => ({
  loadSentry: () => Promise.resolve(sentry),
}));

import { ReportIssueButton } from "@/components/ReportIssueButton";

const DSN = "https://public@o0.ingest.example.invalid/1";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("ReportIssueButton", () => {
  it("renders nothing where Sentry is gated off", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "");
    vi.stubEnv("VERCEL_ENV", "");

    const { container } = render(<ReportIssueButton />);
    expect(container).toBeEmptyDOMElement();
  });

  it("opens the feedback form on click where Sentry reports", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    const user = userEvent.setup();

    render(<ReportIssueButton />);
    await user.click(screen.getByRole("button", { name: "Report a bug" }));

    await vi.waitFor(() => {
      expect(sentry.openFeedbackForm).toHaveBeenCalledTimes(1);
    });
  });
});
