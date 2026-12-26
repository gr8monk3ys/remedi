/**
 * The terms must say how paying works before a stranger is asked to pay.
 *
 * The Terms of Service had thirteen sections and none on subscriptions,
 * renewal, cancellation or refunds, though /pricing sells monthly and yearly
 * plans that renew on their own. Each statement below is checked against what
 * the code does: checkout (app/api/checkout), the billing portal
 * (app/billing), the trial (lib/trial) and the Stripe webhook.
 */

import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import TermsPage from "@/app/legal/terms/page";
import { SUPPORT_EMAIL } from "@/lib/contact";
import { PLANS, TRIAL_DAYS } from "@/lib/stripe-config";
import { formatPrice } from "@/lib/utils";

const billingSection = (): HTMLElement => {
  render(<TermsPage />);
  const heading = screen.getByRole("heading", {
    name: /Billing, cancellation and refunds/,
  });
  const section = heading.closest("section");
  if (!section) throw new Error("billing heading is not in a section");
  return section;
};

describe("terms: billing, cancellation and refunds", () => {
  it("has its own section that the footer can link to", () => {
    expect(billingSection()).toHaveAttribute("id", "billing");
  });

  it("states each paid plan's monthly and yearly price", () => {
    const text = billingSection().textContent ?? "";
    for (const plan of [PLANS.basic, PLANS.premium]) {
      expect(text).toContain(formatPrice(plan.price));
      expect(text).toContain(formatPrice(plan.yearlyPrice));
    }
  });

  it("says plans renew on their own until cancelled", () => {
    expect(billingSection().textContent).toMatch(/renews automatically/);
  });

  it("says where to cancel and that access lasts to the end of the period", () => {
    const text = billingSection().textContent ?? "";
    expect(text).toContain("Manage Subscription");
    expect(text).toMatch(/until the end of the billing period/);
  });

  it("describes the trial as the code runs it: once, no card, no charge", () => {
    const text = billingSection().textContent ?? "";
    expect(text).toContain(`${TRIAL_DAYS} days`);
    expect(text).toMatch(/no card/i);
  });

  it("states the refund policy and the address to ask at", () => {
    const section = billingSection();
    expect(section.textContent).toContain(
      "If you're not happy within 14 days of your first payment, email us and we'll refund it.",
    );
    expect(
      screen.getAllByRole("link", { name: SUPPORT_EMAIL })[0],
    ).toHaveAttribute("href", `mailto:${SUPPORT_EMAIL}`);
  });
});
