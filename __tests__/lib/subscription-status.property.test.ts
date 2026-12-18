/**
 * Property tests for the one mapper from a Stripe subscription status to ours.
 *
 * Every entitlement check keys off the status this writes, so the mapper has
 * to be total (no input leaves it undefined), closed (it only ever produces a
 * status the rest of the app understands) and fail closed (only statuses that
 * Stripe has actually been paid for, or is trialling, grant anything).
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import type Stripe from "stripe";
import {
  subscriptionStatusFor,
  ENTITLING_STATUSES,
} from "@/lib/subscription-status";

// Every status Stripe documents for a subscription, checked against the SDK's
// own union so a typo here fails type-check.
const STRIPE_STATUSES = [
  "active",
  "canceled",
  "incomplete",
  "incomplete_expired",
  "past_due",
  "paused",
  "trialing",
  "unpaid",
] as const satisfies readonly Stripe.Subscription.Status[];

const OUR_STATUSES = [
  "active",
  "trialing",
  "cancelled",
  "suspended",
  "expired",
] as const;

const PAID_OR_TRIALLING = new Set<string>(["active", "trialing"]);

const isStripeStatus = (s: string) =>
  (STRIPE_STATUSES as readonly string[]).includes(s);

// Any string at all, biased toward the real statuses and near-misses of them
// (case, whitespace, our own spelling), which is where a mapper slips.
const anyStatus = fc.oneof(
  fc.constantFrom(...STRIPE_STATUSES),
  fc.constantFrom(...STRIPE_STATUSES).map((s) => s.toUpperCase()),
  fc.constantFrom(...STRIPE_STATUSES).map((s) => ` ${s}`),
  fc.constantFrom(...OUR_STATUSES),
  fc.string(),
);

describe("subscriptionStatusFor (property)", () => {
  it("is total and only produces statuses the app understands", () => {
    fc.assert(
      fc.property(anyStatus, (status) => {
        expect(OUR_STATUSES).toContain(subscriptionStatusFor(status));
      }),
    );
  });

  it("grants entitlement exactly for Stripe's active and trialing", () => {
    fc.assert(
      fc.property(anyStatus, (status) => {
        const entitled = (ENTITLING_STATUSES as readonly string[]).includes(
          subscriptionStatusFor(status),
        );
        expect(entitled).toBe(PAID_OR_TRIALLING.has(status));
      }),
    );
  });

  it("fails closed: anything Stripe has not named maps to expired", () => {
    fc.assert(
      fc.property(
        fc.string().filter((s) => !isStripeStatus(s)),
        (status) => {
          expect(subscriptionStatusFor(status)).toBe("expired");
        },
      ),
    );
  });

  it("maps each real Stripe status to a fixed status", () => {
    // Table check alongside the properties: the properties say what may
    // happen, this pins what does.
    expect(
      Object.fromEntries(
        STRIPE_STATUSES.map((s) => [s, subscriptionStatusFor(s)]),
      ),
    ).toEqual({
      active: "active",
      trialing: "trialing",
      canceled: "cancelled",
      paused: "suspended",
      past_due: "expired",
      unpaid: "expired",
      incomplete: "expired",
      incomplete_expired: "expired",
    });
  });
});
