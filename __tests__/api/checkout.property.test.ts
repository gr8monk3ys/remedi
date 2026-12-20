/**
 * Property tests for POST /api/checkout.
 *
 * The request body decides which price a customer is sent to pay and whether
 * they get a free trial, so: anything that is not a valid request is refused
 * with a 400 before Stripe is touched; a valid one always reaches Stripe with
 * one of our four configured prices, the signed-in user's own id, and a trial
 * only when they asked for one and are eligible, whatever else the body says.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import fc from "fast-check";
import { EVENT_SOURCES } from "@/lib/analytics/conversion-event-types";

const mockWithRateLimit = vi.fn();
const mockIsStripeConfigured = vi.fn();
const mockGetCurrentUser = vi.fn();
const mockCreateCheckoutSession = vi.fn();
const mockGetOrCreateStripeCustomer = vi.fn();
const mockGetPlanByPriceId = vi.fn();
const mockIsTrialEligible = vi.fn();
const mockTrackConversionEvent = vi.fn();
const mockFindSubscriptionByUserId = vi.fn();

const PRICES = {
  basic_month: "price_basic_monthly",
  basic_year: "price_basic_yearly",
  premium_month: "price_premium_monthly",
  premium_year: "price_premium_yearly",
} as const;

vi.mock("@/lib/rate-limit", () => ({
  withRateLimit: (...args: unknown[]) => mockWithRateLimit(...args),
  RATE_LIMITS: { checkout: { limit: 10, window: 60, identifier: "checkout" } },
}));

vi.mock("@/lib/auth", () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock("@/lib/stripe", () => ({
  createCheckoutSession: (...args: unknown[]) =>
    mockCreateCheckoutSession(...args),
  getOrCreateStripeCustomer: (...args: unknown[]) =>
    mockGetOrCreateStripeCustomer(...args),
  isStripeConfigured: () => mockIsStripeConfigured(),
  getPlanByPriceId: (...args: unknown[]) => mockGetPlanByPriceId(...args),
  PRICE_IDS: {
    basic: { monthly: "price_basic_monthly", yearly: "price_basic_yearly" },
    premium: {
      monthly: "price_premium_monthly",
      yearly: "price_premium_yearly",
    },
  },
}));

vi.mock("@/lib/db", () => ({
  findSubscriptionByUserId: (...args: unknown[]) =>
    mockFindSubscriptionByUserId(...args),
}));

vi.mock("@/lib/trial", () => ({
  isTrialEligible: (...args: unknown[]) => mockIsTrialEligible(...args),
}));

vi.mock("@/lib/analytics/conversion-events", () => ({
  trackConversionEvent: (...args: unknown[]) =>
    mockTrackConversionEvent(...args),
  CONVERSION_EVENT_TYPES: { CHECKOUT_STARTED: "checkout_started" },
  EVENT_SOURCES: { PRICING_PAGE: "pricing_page" },
}));

const USER = { id: "user_123", email: "test@example.com", name: "Test" };
const PRICES_LIST = Object.values(PRICES);
const CONFIGURED_PRICES = new Set<string>(PRICES_LIST);

function post(rawBody: string): NextRequest {
  return new NextRequest("http://localhost:3000/api/checkout", {
    method: "POST",
    body: rawBody,
    headers: { "Content-Type": "application/json" },
  });
}

function isJson(raw: string): boolean {
  try {
    JSON.parse(raw);
    return true;
  } catch {
    return false;
  }
}

async function callCheckout(rawBody: string) {
  const { POST } = await import("@/app/api/checkout/route");
  const response = await POST(post(rawBody));
  return { status: response.status, json: await response.json() };
}

function expectStripeUntouched() {
  expect(mockGetOrCreateStripeCustomer).not.toHaveBeenCalled();
  expect(mockCreateCheckoutSession).not.toHaveBeenCalled();
  expect(mockTrackConversionEvent).not.toHaveBeenCalled();
}

// Fields a caller might add to try to steer the session. None of them is
// part of the contract, so none may change what reaches Stripe.
const injected = fc.record(
  {
    userId: fc.string(),
    customerId: fc.string(),
    trialPeriodDays: fc.integer(),
    successUrl: fc.webUrl(),
    amount: fc.integer(),
  },
  { requiredKeys: [] },
);

const validPlanBody = fc.record({
  plan: fc.constantFrom("basic" as const, "premium" as const),
  interval: fc.constantFrom("month" as const, "year" as const),
  withTrial: fc.option(fc.boolean(), { nil: undefined }),
});

beforeEach(() => {
  vi.clearAllMocks();
  mockWithRateLimit.mockResolvedValue({ allowed: true, response: null });
  mockIsStripeConfigured.mockReturnValue(true);
  mockGetCurrentUser.mockResolvedValue(USER);
  mockGetOrCreateStripeCustomer.mockResolvedValue("cus_own");
  mockCreateCheckoutSession.mockResolvedValue({
    url: "https://checkout.stripe.com/pay/cs_test_123",
  });
  mockGetPlanByPriceId.mockImplementation((id: string) =>
    id.includes("premium") ? "premium" : id.includes("basic") ? "basic" : null,
  );
  mockIsTrialEligible.mockResolvedValue(false);
  mockTrackConversionEvent.mockResolvedValue(undefined);
  mockFindSubscriptionByUserId.mockResolvedValue(null);
});

describe("POST /api/checkout (property)", () => {
  it("refuses a body that is not JSON with a 400, before touching Stripe", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string().filter((raw) => !isJson(raw)),
        async (raw) => {
          vi.clearAllMocks();
          const { status, json } = await callCheckout(raw);
          expect(status).toBe(400);
          expect(json.success).toBe(false);
          expectStripeUntouched();
        },
      ),
      { numRuns: 50 },
    );
  });

  it("only ever reaches Stripe with a configured price; otherwise answers 400", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.jsonValue(),
          fc.record(
            {
              priceId: fc.oneof(fc.string(), fc.constantFrom(...PRICES_LIST)),
              plan: fc.oneof(fc.string(), fc.constantFrom("basic", "premium")),
              interval: fc.oneof(fc.string(), fc.constantFrom("month", "year")),
              withTrial: fc.jsonValue(),
            },
            { requiredKeys: [] },
          ),
        ),
        async (body) => {
          vi.clearAllMocks();
          const { status, json } = await callCheckout(JSON.stringify(body));

          if (status === 200) {
            expect(json.success).toBe(true);
            expect(mockCreateCheckoutSession).toHaveBeenCalledTimes(1);
            const [session] = mockCreateCheckoutSession.mock.calls[0]!;
            expect(CONFIGURED_PRICES.has(session.priceId)).toBe(true);
            expect(session.userId).toBe(USER.id);
          } else {
            expect(status).toBe(400);
            expect(json.success).toBe(false);
            expectStripeUntouched();
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it("sends the plan's own price, the user's own ids, and a trial only when asked for and eligible", async () => {
    await fc.assert(
      fc.asyncProperty(
        validPlanBody,
        injected,
        fc.boolean(),
        async (body, extra, eligible) => {
          vi.clearAllMocks();
          mockIsTrialEligible.mockResolvedValue(eligible);

          const { status } = await callCheckout(
            JSON.stringify({ ...extra, ...body }),
          );
          expect(status).toBe(200);

          const [session] = mockCreateCheckoutSession.mock.calls[0]!;
          expect(session.priceId).toBe(
            PRICES[`${body.plan}_${body.interval}` as const],
          );
          expect(session.userId).toBe(USER.id);
          expect(session.customerId).toBe("cus_own");
          expect(session.trialPeriodDays).toBe(
            body.withTrial === true && eligible ? 7 : undefined,
          );
          // Eligibility is only consulted for a trial that was asked for.
          expect(mockIsTrialEligible).toHaveBeenCalledTimes(
            body.withTrial === true ? 1 : 0,
          );
        },
      ),
      { numRuns: 100 },
    );
  });

  it("accepts a legacy priceId only when it is one of ours", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(fc.string(), fc.constantFrom(...PRICES_LIST)),
        async (priceId) => {
          vi.clearAllMocks();
          const { status, json } = await callCheckout(
            JSON.stringify({ priceId }),
          );

          if (CONFIGURED_PRICES.has(priceId)) {
            expect(status).toBe(200);
            const [session] = mockCreateCheckoutSession.mock.calls[0]!;
            expect(session.priceId).toBe(priceId);
          } else {
            expect(status).toBe(400);
            expect(json.error.code).toMatch(/INVALID_PRICE|VALIDATION_ERROR/);
            expectStripeUntouched();
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it("records a known source as sent; anything else falls back to pricing_page without refusing", async () => {
    const known: unknown[] = Object.values(EVENT_SOURCES);
    await fc.assert(
      fc.asyncProperty(
        validPlanBody,
        fc.option(
          fc.oneof(fc.constantFrom(...known), fc.string(), fc.jsonValue()),
          { nil: undefined },
        ),
        async (body, source) => {
          vi.clearAllMocks();
          const { status } = await callCheckout(
            JSON.stringify(source === undefined ? body : { ...body, source }),
          );

          expect(status).toBe(200);
          expect(mockCreateCheckoutSession).toHaveBeenCalledTimes(1);
          const [event] = mockTrackConversionEvent.mock.calls[0]!;
          expect(event.eventSource).toBe(
            known.includes(source) ? source : "pricing_page",
          );
        },
      ),
      { numRuns: 100 },
    );
  });

  it("never starts a second subscription for someone already paying or trialing", async () => {
    await fc.assert(
      fc.asyncProperty(
        validPlanBody,
        fc.option(
          fc.record({
            stripeSubscriptionId: fc.option(fc.constant("sub_existing"), {
              nil: null,
            }),
            status: fc.constantFrom(
              "active",
              "trialing",
              "cancelled",
              "suspended",
              "expired",
            ),
            plan: fc.constantFrom("free", "basic", "premium"),
          }),
          { nil: null },
        ),
        async (body, row) => {
          vi.clearAllMocks();
          mockFindSubscriptionByUserId.mockResolvedValue(row);

          const { status, json } = await callCheckout(JSON.stringify(body));

          const paying =
            row !== null &&
            row.stripeSubscriptionId !== null &&
            (row.status === "active" || row.status === "trialing");
          if (paying) {
            expect(status).toBe(409);
            expect(json.error.code).toBe("ALREADY_SUBSCRIBED");
            expectStripeUntouched();
          } else {
            expect(status).toBe(200);
            expect(mockCreateCheckoutSession).toHaveBeenCalledTimes(1);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
