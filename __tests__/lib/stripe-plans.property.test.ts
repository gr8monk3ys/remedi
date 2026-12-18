/**
 * Property tests for plan configuration and the price-to-plan lookup.
 *
 * These decide what a customer is charged for and what they get for it, so
 * the properties are about never granting more than was paid for: an unknown
 * price grants no plan, an unknown plan name reads as free, a higher tier is
 * never worth less than a lower one, and a yearly price is never dearer than
 * twelve months.
 */

import { describe, it, expect, vi, afterEach } from "vitest";
import fc from "fast-check";
import {
  PLANS,
  PLAN_LIMITS,
  YEARLY_DISCOUNT_PERCENT,
  getPlanLimits,
  getPlanLimit,
  getUsagePercentage,
  isPlanFeatureAvailable,
  isWithinLimit,
  parsePlanType,
  type PlanType,
} from "@/lib/stripe-config";

vi.mock("stripe", () => ({
  default: class MockStripe {},
}));

const PLAN_TYPES = Object.keys(PLANS) as PlanType[];
const TIER_STEPS = [
  ["FREE", "BASIC"],
  ["BASIC", "PREMIUM"],
] as const;
const FEATURES = ["favorites", "searchesPerDay", "aiSearches"] as const;

// -1 means unlimited everywhere in the plan config.
const asCapacity = (limit: number) =>
  limit === -1 ? Number.POSITIVE_INFINITY : limit;

const limit = fc.oneof(fc.constant(-1), fc.nat({ max: 10_000 }));
const usage = fc.nat({ max: 20_000 });

describe("parsePlanType (property)", () => {
  it("always returns a real plan", () => {
    fc.assert(
      fc.property(fc.option(fc.string(), { nil: undefined }), (value) => {
        expect(PLAN_TYPES).toContain(parsePlanType(value));
      }),
    );
  });

  it("reads a real plan name in any case as that plan", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...PLAN_TYPES),
        fc.boolean(),
        (plan, upper) => {
          expect(parsePlanType(upper ? plan.toUpperCase() : plan)).toBe(plan);
        },
      ),
    );
  });

  it("reads anything else as free, never as a paid plan", () => {
    fc.assert(
      fc.property(
        fc
          .string()
          .filter((s) => !PLAN_TYPES.includes(s.toLowerCase() as PlanType)),
        (value) => {
          expect(parsePlanType(value)).toBe("free");
        },
      ),
    );
  });
});

describe("usage limits (property)", () => {
  it("unlimited (-1) always allows, otherwise usage must stay below", () => {
    fc.assert(
      fc.property(limit, usage, (max, used) => {
        expect(isWithinLimit(max, used)).toBe(used < asCapacity(max));
      }),
    );
  });

  it("is monotone: allowed at some usage means allowed at any lower usage", () => {
    fc.assert(
      fc.property(limit, usage, usage, (max, a, b) => {
        const [low, high] = a <= b ? [a, b] : [b, a];
        if (isWithinLimit(max, high)) {
          expect(isWithinLimit(max, low)).toBe(true);
        }
      }),
    );
  });

  it("reports a percentage between 0 and 100 that never falls as usage rises", () => {
    fc.assert(
      fc.property(limit, usage, usage, (max, a, b) => {
        const [low, high] = a <= b ? [a, b] : [b, a];
        const pLow = getUsagePercentage(max, low);
        const pHigh = getUsagePercentage(max, high);
        expect(pLow).toBeGreaterThanOrEqual(0);
        expect(pHigh).toBeLessThanOrEqual(100);
        expect(pHigh).toBeGreaterThanOrEqual(pLow);
        if (max === -1) expect(pHigh).toBe(0);
        if (max >= 0 && high >= max) expect(pHigh).toBe(100);
      }),
    );
  });

  it("feature checks agree with the plan's own limit", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...PLAN_TYPES),
        fc.constantFrom(...FEATURES),
        usage,
        (plan, feature, used) => {
          expect(isPlanFeatureAvailable(plan, feature, used)).toBe(
            isWithinLimit(getPlanLimit(plan, feature), used),
          );
        },
      ),
    );
  });

  it("every plan resolves to its own tier's limits", () => {
    for (const plan of PLAN_TYPES) {
      expect(getPlanLimits(plan)).toBe(
        PLAN_LIMITS[plan.toUpperCase() as keyof typeof PLAN_LIMITS],
      );
    }
  });
});

describe("plan tiers", () => {
  it("a higher tier never gives less than a lower one", () => {
    const keys = Object.keys(PLAN_LIMITS.FREE) as Array<
      keyof typeof PLAN_LIMITS.FREE
    >;
    fc.assert(
      fc.property(
        fc.constantFrom(...keys),
        fc.constantFrom(...TIER_STEPS),
        (key, [lower, higher]) => {
          const a: unknown = PLAN_LIMITS[lower][key];
          const b: unknown = PLAN_LIMITS[higher][key];
          if (typeof a === "number" && typeof b === "number") {
            expect(asCapacity(b)).toBeGreaterThanOrEqual(asCapacity(a));
          } else {
            // A feature flag a lower tier has, a higher tier also has.
            expect(Number(b)).toBeGreaterThanOrEqual(Number(a));
          }
        },
      ),
    );
  });

  it("a yearly price is the discounted twelve months, never dearer", () => {
    for (const plan of [PLANS.basic, PLANS.premium]) {
      const twelveMonths = plan.price * 12;
      expect(plan.yearlyPrice).toBeLessThanOrEqual(twelveMonths);
      expect(plan.yearlyPrice).toBeCloseTo(
        twelveMonths * (1 - YEARLY_DISCOUNT_PERCENT / 100),
        1,
      );
    }
    expect(PLANS.free.price).toBe(0);
  });
});

describe("price and key lookups in lib/stripe (property)", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.resetModules();
  });

  const PRICE_ENV = [
    ["STRIPE_BASIC_MONTHLY_PRICE_ID", "basic"],
    ["STRIPE_BASIC_YEARLY_PRICE_ID", "basic"],
    ["STRIPE_PREMIUM_MONTHLY_PRICE_ID", "premium"],
    ["STRIPE_PREMIUM_YEARLY_PRICE_ID", "premium"],
  ] as const;

  it("maps exactly the four configured prices to plans, and nothing else", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(fc.string({ minLength: 1 }), {
          minLength: 4,
          maxLength: 4,
        }),
        fc.string(),
        async (priceIds, other) => {
          process.env = { ...originalEnv };
          PRICE_ENV.forEach(([name], i) => {
            process.env[name] = priceIds[i]!;
          });
          vi.resetModules();
          const { getPlanByPriceId } = await import("@/lib/stripe");

          PRICE_ENV.forEach(([, plan], i) => {
            expect(getPlanByPriceId(priceIds[i]!)).toBe(plan);
          });
          if (!priceIds.includes(other)) {
            expect(getPlanByPriceId(other)).toBeNull();
          }
        },
      ),
      { numRuns: 25 },
    );
  });

  it("grants no plan for any price when no prices are configured", async () => {
    process.env = { ...originalEnv };
    for (const [name] of PRICE_ENV) delete process.env[name];
    vi.resetModules();
    const { getPlanByPriceId } = await import("@/lib/stripe");

    fc.assert(
      fc.property(fc.string(), (priceId) => {
        expect(getPlanByPriceId(priceId)).toBeNull();
      }),
    );
  });

  it("only reports live mode for a live key, and never for a test key", async () => {
    const { getStripeMode } = await import("@/lib/stripe");
    const key = (prefix: string) =>
      fc.oneof(
        fc.string(),
        fc.string().map((s) => `${prefix}_test_${s}`),
        fc.string().map((s) => `${prefix}_live_${s}`),
      );

    fc.assert(
      fc.property(key("sk"), key("pk"), (secret, publishable) => {
        process.env.STRIPE_SECRET_KEY = secret;
        process.env.STRIPE_PUBLISHABLE_KEY = publishable;
        const isTest =
          secret.startsWith("sk_test_") || publishable.startsWith("pk_test_");
        const isLive =
          secret.startsWith("sk_live_") || publishable.startsWith("pk_live_");

        expect(getStripeMode()).toBe(
          isTest ? "test" : isLive ? "live" : "unknown",
        );
      }),
    );
  });
});
