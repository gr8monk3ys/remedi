/**
 * Someone on the free trial must be able to buy the plan they are trying.
 *
 * A no-card trial is stored as { plan: "premium", status: "trialing" } with no
 * Stripe subscription. The billing pages read that plan as already bought: they
 * marked Premium "Current Plan", disabled its button, and called the trial
 * "Expired" on its first day.
 */

import { fromAny } from "@total-typescript/shoehorn";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockSubscription = vi.fn();
const mockUser = vi.fn();
const mockPost = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    subscription: { findUnique: (...a: unknown[]) => mockSubscription(...a) },
    user: { findUnique: (...a: unknown[]) => mockUser(...a) },
    favorite: { count: vi.fn(async () => 0) },
    searchHistory: { count: vi.fn(async () => 0) },
  },
}));
vi.mock("@/lib/auth", () => ({
  getCurrentUser: vi.fn(async () => ({ id: "u1", email: "a@b.c" })),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  apiClient: { post: (...a: unknown[]) => mockPost(...a) },
}));

import BillingPage from "@/app/billing/page";
import SubscriptionPage from "@/app/dashboard/subscription/page";
import { ApiClientError } from "@/lib/api/client";

const DAY = 24 * 60 * 60 * 1000;

function givenTrial(endsInDays: number): void {
  const end = new Date(Date.now() + endsInDays * DAY);
  const subscription = {
    plan: "premium",
    status: "trialing",
    stripeSubscriptionId: null,
    expiresAt: end,
  };
  mockSubscription.mockResolvedValue(subscription);
  mockUser.mockResolvedValue({
    hasUsedTrial: true,
    trialStartDate: new Date(end.getTime() - 7 * DAY),
    trialEndDate: end,
    subscription,
  });
}

function givenPaid(): void {
  const subscription = {
    plan: "premium",
    status: "active",
    stripeSubscriptionId: "sub_1",
  };
  mockSubscription.mockResolvedValue(subscription);
  mockUser.mockResolvedValue({
    hasUsedTrial: true,
    trialStartDate: null,
    trialEndDate: null,
    subscription,
  });
}

const renderBilling = async (params = {}): Promise<void> => {
  render(
    (await BillingPage(
      fromAny({ searchParams: Promise.resolve(params) }),
    )) as React.ReactElement,
  );
};
const renderSubscription = async (): Promise<void> => {
  render((await SubscriptionPage()) as React.ReactElement);
};

beforeEach(() => {
  vi.clearAllMocks();
  mockPost.mockRejectedValue(
    new ApiClientError("Checkout is unavailable", "CHECKOUT_ERROR", 500),
  );
});

describe("/billing", () => {
  it.each([
    ["during the trial", 5],
    ["after the trial has ended", -5],
  ])("sells Premium %s", async (_when, days) => {
    givenTrial(days);
    await renderBilling();

    const buttons = screen.getAllByRole("button", { name: "Get Started" });
    expect(buttons).toHaveLength(2); // Basic and Premium
    await userEvent.click(buttons[1]!);
    expect(mockPost).toHaveBeenCalledWith(
      "/api/checkout",
      expect.objectContaining({ plan: "premium" }),
    );
  });

  it("says the trial is a trial and when it ends", async () => {
    givenTrial(5);
    await renderBilling();
    expect(screen.getByText("Premium free trial")).toBeInTheDocument();
    expect(screen.getByText("Trial ends")).toBeInTheDocument();
    expect(screen.queryByText(/Status:/)).not.toBeInTheDocument();
  });

  it("says a finished trial has ended", async () => {
    givenTrial(-5);
    await renderBilling();
    expect(screen.getByText(/free trial has ended/i)).toBeInTheDocument();
    expect(screen.queryByText(/Status:/)).not.toBeInTheDocument();
  });

  it("does not call a trial an active subscription after checkout", async () => {
    givenTrial(5);
    await renderBilling({ success: "true" });
    expect(screen.getByText(/we have your payment/i)).toBeInTheDocument();
  });

  it("still does not sell Premium twice", async () => {
    givenPaid();
    await renderBilling();
    expect(screen.getByRole("button", { name: "Current Plan" })).toBeDisabled();
  });
});

describe("/dashboard/subscription", () => {
  it("calls a running trial a free trial, and sells Premium", async () => {
    givenTrial(5);
    await renderSubscription();

    expect(screen.getByText("Free trial")).toBeInTheDocument();
    expect(screen.queryByText("Expired")).not.toBeInTheDocument();
    const buttons = screen.getAllByRole("button", { name: "Upgrade" });
    expect(buttons).toHaveLength(2);
    await userEvent.click(buttons[1]!);
    expect(mockPost).toHaveBeenCalledWith(
      "/api/checkout",
      expect.objectContaining({ plan: "premium" }),
    );
  });

  it("puts someone whose trial ended back on Free", async () => {
    givenTrial(-5);
    await renderSubscription();
    expect(
      screen.getByRole("heading", { name: "Free Plan" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Upgrade" })).toHaveLength(2);
  });

  it("says so when checkout cannot start", async () => {
    givenTrial(5);
    await renderSubscription();
    await userEvent.click(
      screen.getAllByRole("button", { name: "Upgrade" })[1]!,
    );
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Checkout is unavailable",
      ),
    );
  });
});
