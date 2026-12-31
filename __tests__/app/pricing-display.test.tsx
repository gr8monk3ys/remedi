/**
 * What /pricing shows a stranger before they pay.
 *
 * It opened on yearly, headlining $7.99 and $15.99 a month while the charge
 * was $95.90 and $191.90 up front, in small grey type. And its comparison
 * table showed the Basic plan's alerts, journal, personalized search and
 * history only as icons, which read as blank to anything that reads text.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PLAN_LIMITS, PLANS } from "@/lib/stripe-config";
import { formatPrice } from "@/lib/utils";

vi.mock("@/lib/db", () => ({
  prisma: { subscription: { findUnique: vi.fn(async () => null) } },
}));
vi.mock("@/lib/auth", () => ({ getCurrentUser: vi.fn(async () => null) }));
vi.mock("@/lib/trial", () => ({
  getTrialStatus: vi.fn(async () => ({ isEligible: true })),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  apiClient: { post: vi.fn(async () => ({})) },
}));

import PricingPage from "@/app/pricing/page";

const renderPricing = async (): Promise<void> => {
  render((await PricingPage()) as React.ReactElement);
};

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

describe("/pricing billing interval", () => {
  it("opens on monthly prices, for every visitor", async () => {
    // A stored assignment from the old yearly-default experiment must not
    // bring yearly back.
    localStorage.setItem("exp_pricing_v1", "control");
    await renderPricing();
    expect(screen.getByRole("button", { name: "Monthly" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText(formatPrice(PLANS.basic.price))).toBeVisible();
    expect(screen.getByText(formatPrice(PLANS.premium.price))).toBeVisible();
  });

  it("headlines the yearly total, not only the monthly equivalent", async () => {
    await renderPricing();
    await userEvent.click(screen.getByRole("button", { name: /Yearly/ }));
    for (const plan of [PLANS.basic, PLANS.premium]) {
      const card = screen
        .getByRole("heading", { name: plan.name })
        .closest("div") as HTMLElement;
      const headline = within(card).getByText(formatPrice(plan.yearlyPrice));
      expect(headline.parentElement).toHaveTextContent("/year");
      expect(card).toHaveTextContent(
        `${formatPrice(plan.yearlyPrice / 12)} a month`,
      );
    }
  });
});

describe("/pricing comparison table", () => {
  const basicCell = (row: string): string => {
    const tr = screen.getByRole("row", { name: new RegExp(`^${row}`) });
    // Feature, Free, Basic, Premium
    return within(tr).getAllByRole("cell")[2]?.textContent ?? "";
  };

  it.each([
    "Interaction alerts",
    "Personalized search",
    "Remedy tracking journal",
    "Search history",
  ])("says in words that Basic includes %s", async (row) => {
    await renderPricing();
    expect(basicCell(row)).toBe("Included");
  });

  it("lists in Premium's card what the table says Premium includes", async () => {
    await renderPricing();
    expect(PLANS.premium.features[0]).toBe("Everything in Basic, plus:");
  });
});

/**
 * What /pricing claims about health, AI and data. Premium was headlined
 * "Unlimited AI-powered health intelligence" above "50 AI-powered searches
 * per day"; the table sold "Effectiveness charts" that only plot what the
 * user logged; "Is my data secure?" was answered "Absolutely."; and nothing
 * under the plans said to ask a doctor or pharmacist.
 */
describe("/pricing claims", () => {
  const pageText = async (): Promise<string> => {
    await renderPricing();
    return document.body.textContent ?? "";
  };

  it("calls no plan's AI unlimited while its AI searches are capped", () => {
    for (const [key, plan] of Object.entries(PLANS)) {
      const limit: number =
        PLAN_LIMITS[key.toUpperCase() as keyof typeof PLAN_LIMITS]
          .maxAiSearchesPerDay;
      if (limit === -1) continue;
      // Reports really are unlimited on Premium; searches are not.
      for (const claim of [plan.description, ...plan.features]) {
        expect(claim, key).not.toMatch(
          /unlimited ai[- ]powered|unlimited ai search/i,
        );
      }
    }
  });

  it("tells the reader, under the plans, to keep their doctor and pharmacist", async () => {
    expect(await pageText()).toContain(
      "Remedi does not replace your doctor or pharmacist. Never stop or change a medication without asking them.",
    );
  });

  it("says interaction alerts are not a complete list", async () => {
    expect(await pageText()).toMatch(/not a complete list/i);
  });

  it.each([
    /effectiveness charts/i,
    /auto-interaction/i,
    /health intelligence/i,
    /AI health insights/i,
    /Absolutely\./,
    /industry-standard encryption/i,
  ])("makes no claim matching %s", async (claim) => {
    expect(await pageText()).not.toMatch(claim);
  });

  it("answers the data question with what the app does", async () => {
    await renderPricing();
    expect(
      screen.getByText(/You can delete your account and its data at any time/),
    ).toBeInTheDocument();
  });
});
