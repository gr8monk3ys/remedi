/**
 * Analytics: Vercel Web Analytics is cookieless, so it counts every visitor
 * whatever they chose in the banner. Google Analytics sets cookies, so it
 * stays off until the visitor accepts.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { Analytics } from "@/components/analytics";
import { COOKIE_CONSENT_EVENT } from "@/lib/cookie-consent";

vi.mock("@vercel/analytics/next", () => ({
  Analytics: () => <div data-testid="vercel-analytics" />,
}));

vi.mock("next/script", () => ({
  default: ({ src, id }: { src?: string; id?: string }) => (
    <div data-testid="script" data-src={src} data-id={id} />
  ),
}));

const GA_ID = "G-TEST123";

function gaScripts(): HTMLElement[] {
  return screen
    .queryAllByTestId("script")
    .filter(
      (el) =>
        (el.dataset.src !== undefined &&
          new URL(el.dataset.src).hostname === "www.googletagmanager.com") ||
        el.dataset.id === "google-analytics",
    );
}

describe("Analytics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("leaves Vercel Web Analytics out off Vercel, where its script would 404", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "");
    vi.mocked(localStorage.getItem).mockReturnValue("accepted");
    render(<Analytics />);
    expect(screen.queryByTestId("vercel-analytics")).toBeNull();
  });

  it.each([null, "declined", "accepted"])(
    "mounts Vercel Web Analytics whatever the consent (stored: %s)",
    (stored) => {
      vi.mocked(localStorage.getItem).mockReturnValue(stored);
      render(<Analytics googleAnalyticsId={GA_ID} />);
      expect(screen.getByTestId("vercel-analytics")).toBeTruthy();
    },
  );

  it.each([null, "declined"])(
    "keeps Google Analytics off without accepted consent (stored: %s)",
    (stored) => {
      vi.mocked(localStorage.getItem).mockReturnValue(stored);
      render(<Analytics googleAnalyticsId={GA_ID} />);
      expect(gaScripts()).toHaveLength(0);
    },
  );

  it("loads Google Analytics once consent is accepted, without a reload", () => {
    vi.mocked(localStorage.getItem).mockReturnValue(null);
    render(<Analytics googleAnalyticsId={GA_ID} />);
    expect(gaScripts()).toHaveLength(0);

    vi.mocked(localStorage.getItem).mockReturnValue("accepted");
    act(() => {
      window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_EVENT));
    });
    expect(gaScripts()).toHaveLength(2);
  });
});
