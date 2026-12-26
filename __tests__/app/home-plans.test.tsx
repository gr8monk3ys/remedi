/**
 * A visitor should learn from the homepage that there are accounts and paid
 * plans, and what they cost, before meeting a limit. The homepage never
 * mentioned an account, a plan or a price.
 */

import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { PLAN_LIMITS, PLANS, TRIAL_DAYS } from "@/lib/stripe-config";
import { formatPrice } from "@/lib/utils";

vi.mock("@/components/home/OnboardingWrapper", () => ({
  OnboardingWrapper: () => null,
}));
vi.mock("@/components/home/SearchSection", () => ({
  SearchSection: () => null,
}));
vi.mock("@/components/home/FavoritesSection", () => ({
  FavoritesSection: () => null,
}));

import Home from "@/app/page";

describe("homepage plans line", () => {
  const line = (): string => {
    render(<Home />);
    return screen.getByTestId("home-plans").textContent ?? "";
  };

  it("states the free account's real limit, read from the plan limits", () => {
    expect(line()).toContain(
      `${PLAN_LIMITS.FREE.maxSearchesPerDay} searches a day`,
    );
  });

  it("states where paid plans start and the trial as it runs", () => {
    const text = line();
    expect(text).toContain(formatPrice(PLANS.basic.price));
    expect(text).toContain(`${TRIAL_DAYS} days`);
  });

  it("offers a way to sign up and a way to see the plans", () => {
    render(<Home />);
    expect(
      screen.getByRole("link", { name: "Create a free account" }),
    ).toHaveAttribute("href", "/sign-up");
    expect(screen.getByRole("link", { name: "See plans" })).toHaveAttribute(
      "href",
      "/pricing",
    );
  });
});
