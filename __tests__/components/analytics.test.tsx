/**
 * Analytics: Vercel Web Analytics must stay off until the visitor accepts cookies.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { Analytics } from "@/components/analytics";
import { COOKIE_CONSENT_EVENT } from "@/lib/cookie-consent";

vi.mock("@vercel/analytics/next", () => ({
  Analytics: () => <div data-testid="vercel-analytics" />,
}));

describe("Analytics (Vercel Web Analytics)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([null, "declined"])(
    "does not mount without accepted consent (stored: %s)",
    (stored) => {
      vi.mocked(localStorage.getItem).mockReturnValue(stored);
      render(<Analytics />);
      expect(screen.queryByTestId("vercel-analytics")).toBeNull();
    },
  );

  it("mounts once consent is accepted, without a reload", () => {
    vi.mocked(localStorage.getItem).mockReturnValue(null);
    render(<Analytics />);
    expect(screen.queryByTestId("vercel-analytics")).toBeNull();

    vi.mocked(localStorage.getItem).mockReturnValue("accepted");
    act(() => {
      window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_EVENT));
    });
    expect(screen.getByTestId("vercel-analytics")).toBeTruthy();
  });
});
