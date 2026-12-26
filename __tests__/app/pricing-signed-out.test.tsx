/**
 * Pricing, for someone who has no account yet.
 *
 * The page promises everyone a free Premium trial, but showed a visitor no way
 * to start it, told them Free was already their "Current Plan", and sent every
 * button to the sign-in form, which is for people who already have an account.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockPush = vi.fn();
const mockUser = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: { subscription: { findUnique: vi.fn(async () => null) } },
}));
vi.mock("@/lib/auth", () => ({ getCurrentUser: () => mockUser() }));
vi.mock("@/lib/trial", () => ({
  getTrialStatus: vi.fn(async () => ({ isEligible: false })),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: vi.fn() }),
}));
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  apiClient: { post: vi.fn(async () => ({})) },
}));

import PricingPage from "@/app/pricing/page";

const renderPricing = async (user: unknown): Promise<void> => {
  mockUser.mockResolvedValue(user);
  render((await PricingPage()) as React.ReactElement);
};

beforeEach(() => vi.clearAllMocks());

describe("/pricing signed out", () => {
  it.each([
    ["Create Free Account", "/sign-up?redirect_url=/dashboard"],
    ["Get Started", "/sign-up?redirect_url=/pricing"],
    ["Start 7-Day Free Trial", "/sign-up?redirect_url=/pricing"],
    ["Subscribe Now", "/sign-up?redirect_url=/pricing"],
  ])("%s leads to creating an account", async (name, path) => {
    await renderPricing(null);
    await userEvent.click(screen.getByRole("button", { name }));
    expect(mockPush).toHaveBeenCalledWith(path);
  });

  it("does not claim a visitor already has a plan", async () => {
    await renderPricing(null);
    expect(screen.queryByText("Current Plan")).not.toBeInTheDocument();
  });

  it("keeps the sign-in link for people who have an account", async () => {
    await renderPricing(null);
    expect(screen.getByRole("link", { name: /sign in/i })).toHaveAttribute(
      "href",
      "/sign-in?redirect_url=/pricing",
    );
  });
});

describe("/pricing signed in", () => {
  it("does not offer the trial to someone who has used it", async () => {
    await renderPricing({ id: "u1" });
    expect(
      screen.queryByRole("button", { name: /free trial/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Current Plan" })).toBeDisabled();
  });
});

/*
 * California's auto-renewal law asks for the renewal terms in plain sight
 * before the charge, beside the buttons, not only in the FAQ and the Terms.
 */
describe("/pricing renewal terms", () => {
  it("says beside the plans that paid plans renew, how to cancel, and the refund window", async () => {
    await renderPricing(null);
    const terms = screen.getByText(/renew automatically/i);
    expect(terms).toHaveTextContent(/until you cancel/i);
    expect(terms).toHaveTextContent(/Billing/);
    expect(terms).toHaveTextContent(/14 days/);
    expect(
      screen.getByRole("link", { name: /billing and refunds/i }),
    ).toHaveAttribute("href", "/legal/terms#billing");
  });
});
