/**
 * A first visitor used to get three layers at once over the search box: the
 * welcome tour, the cookie banner and the install-app prompt. They now come
 * one at a time: the cookie choice first, then the tour, and the install
 * prompt only on a return visit.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { PWARegister } from "@/components/PWARegister";
import { OnboardingWrapper } from "@/components/home/OnboardingWrapper";
import { COOKIE_CONSENT_EVENT } from "@/lib/cookie-consent";
import { OnboardingProvider } from "@/lib/context/OnboardingContext";

let stored: Record<string, string> = {};

beforeEach(() => {
  vi.clearAllMocks();
  stored = {};
  vi.mocked(localStorage.getItem).mockImplementation(
    (key: string) => stored[key] ?? null,
  );
});

function fireInstallPrompt(): void {
  const event = new Event("beforeinstallprompt");
  Object.assign(event, {
    prompt: vi.fn(),
    userChoice: Promise.resolve({ outcome: "dismissed" }),
  });
  act(() => {
    window.dispatchEvent(event);
  });
}

describe("install prompt", () => {
  // The install listener is only wired up in production builds.
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "production");
    return () => vi.unstubAllEnvs();
  });

  it("stays hidden on a first visit", () => {
    render(<PWARegister />);
    fireInstallPrompt();
    expect(screen.queryByText("Install Remedi App")).not.toBeInTheDocument();
  });

  it("shows on a return visit", () => {
    stored["remedi_first_visit"] = "true";
    render(<PWARegister />);
    fireInstallPrompt();
    expect(screen.getByText("Install Remedi App")).toBeInTheDocument();
  });

  it("stays hidden for 30 days after Not Now", () => {
    stored["remedi_first_visit"] = "true";
    stored["pwa-install-dismissed"] = String(Date.now() - 24 * 60 * 60 * 1000);
    render(<PWARegister />);
    fireInstallPrompt();
    expect(screen.queryByText("Install Remedi App")).not.toBeInTheDocument();
  });
});

describe("welcome tour", () => {
  it("waits for the cookie choice before opening", async () => {
    render(
      <OnboardingProvider>
        <OnboardingWrapper />
      </OnboardingProvider>,
    );
    // Give the lazily loaded tour time to appear if it were going to.
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(
      screen.queryByRole("dialog", { name: /welcome to remedi/i }),
    ).not.toBeInTheDocument();

    stored["cookie-consent"] = "declined";
    act(() => {
      window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_EVENT));
    });

    await waitFor(() =>
      expect(
        screen.getByRole("dialog", { name: /welcome to remedi/i }),
      ).toBeInTheDocument(),
    );
  });
});
