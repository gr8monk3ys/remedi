/**
 * A first visitor used to get three layers at once over the search box: the
 * welcome tour, the cookie banner and the install-app prompt. Now the cookie
 * bar is the only one: the tour opens only when asked for, and the install
 * prompt waits for a return visit (a second browser session).
 */

import { beforeAll, describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PWARegister } from "@/components/PWARegister";
import { OnboardingWrapper } from "@/components/home/OnboardingWrapper";
import { COOKIE_CONSENT_EVENT } from "@/lib/cookie-consent";
import { OnboardingProvider } from "@/lib/context/OnboardingContext";
import { VISIT_COUNT_KEY } from "@/lib/pwa-install";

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
    // One earlier session on record: this page load is the second visit.
    stored[VISIT_COUNT_KEY] = "1";
    render(<PWARegister />);
    fireInstallPrompt();
    expect(screen.getByText("Install Remedi App")).toBeInTheDocument();
  });

  it("stays hidden for 30 days after Not Now", () => {
    stored[VISIT_COUNT_KEY] = "1";
    stored["pwa-install-dismissed"] = String(Date.now() - 24 * 60 * 60 * 1000);
    render(<PWARegister />);
    fireInstallPrompt();
    expect(screen.queryByText("Install Remedi App")).not.toBeInTheDocument();
  });
});

describe("welcome tour", () => {
  // OnboardingWrapper loads the tour lazily. Loading it here first keeps the
  // tests from depending on how long that first import takes.
  beforeAll(() => import("@/components/onboarding/WelcomeModal"), 60_000);

  it("does not open by itself, even after the cookie choice", async () => {
    render(
      <OnboardingProvider>
        <OnboardingWrapper />
      </OnboardingProvider>,
    );

    stored["cookie-consent"] = "declined";
    act(() => {
      window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_EVENT));
    });

    // Give the lazily loaded tour time to appear if it were going to.
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(
      screen.queryByRole("dialog", { name: /welcome to remedi/i }),
    ).not.toBeInTheDocument();
  });

  it("opens from its button", async () => {
    const user = userEvent.setup();
    render(
      <OnboardingProvider>
        <OnboardingWrapper />
      </OnboardingProvider>,
    );

    await user.click(
      screen.getByRole("button", { name: "Take the guided tour" }),
    );

    await waitFor(() =>
      expect(
        screen.getByRole("dialog", { name: /welcome to remedi/i }),
      ).toBeInTheDocument(),
    );
  });
});
