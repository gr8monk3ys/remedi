/**
 * Property tests for GET /api/subscription.
 *
 * Whatever a subscription row holds, the response names a real plan with
 * that plan's own details, calls it active only when the row's status is
 * "active", and offers management only for a row linked to Stripe.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import fc from "fast-check";
import { PLANS, type PlanType } from "@/lib/stripe-config";

const mockGetCurrentUser = vi.fn();
const mockFindUnique = vi.fn();

vi.mock("@/lib/auth", () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    subscription: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
    },
  },
}));

// The route takes PLANS and parsePlanType from lib/stripe, which re-exports
// them from the client-safe config. Use the real ones.
vi.mock("@/lib/stripe", async () => vi.importActual("@/lib/stripe-config"));

vi.mock("@/lib/logger", () => ({
  createLogger: () => ({
    info: () => {},
    warn: () => {},
    error: () => {},
    debug: () => {},
  }),
}));

const PLAN_TYPES = Object.keys(PLANS) as PlanType[];

const aRow = fc.record({
  id: fc.string(),
  plan: fc.oneof(
    fc.constantFrom(...PLAN_TYPES),
    fc.constantFrom(...PLAN_TYPES).map((p) => p.toUpperCase()),
    fc.string(),
  ),
  status: fc.oneof(
    fc.constantFrom("active", "trialing", "cancelled", "suspended", "expired"),
    fc.string(),
  ),
  interval: fc.option(fc.constantFrom("month", "year"), { nil: null }),
  stripeSubscriptionId: fc.option(fc.string(), { nil: null }),
  currentPeriodEnd: fc.option(fc.date({ noInvalidDate: true }), { nil: null }),
  cancelAtPeriodEnd: fc.boolean(),
});

beforeEach(() => {
  mockGetCurrentUser.mockResolvedValue({ id: "user_123", email: "a@b.c" });
});

describe("GET /api/subscription (property)", () => {
  it("reports a real plan, its own details, and active only for active", async () => {
    const { GET } = await import("@/app/api/subscription/route");

    await fc.assert(
      fc.asyncProperty(fc.option(aRow, { nil: null }), async (row) => {
        mockFindUnique.mockResolvedValue(row);

        const response = await GET();
        const { data } = await response.json();

        expect(response.status).toBe(200);
        expect(PLAN_TYPES).toContain(data.plan);
        expect(data.planDetails).toEqual(
          JSON.parse(JSON.stringify(PLANS[data.plan as PlanType])),
        );
        expect(data.canUpgrade).toBe(
          data.plan === "free" || data.plan === "basic",
        );

        if (row === null) {
          expect(data.plan).toBe("free");
          return;
        }
        expect(data.isActive).toBe(row.status === "active");
        expect(data.canManage).toBe(Boolean(row.stripeSubscriptionId));
        // A plan name we do not recognise never reads as a paid plan.
        if (!PLAN_TYPES.includes(row.plan.toLowerCase() as PlanType)) {
          expect(data.plan).toBe("free");
        }
      }),
      { numRuns: 200 },
    );
  });
});
