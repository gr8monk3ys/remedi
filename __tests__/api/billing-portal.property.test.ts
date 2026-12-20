/**
 * Property tests for POST /api/billing-portal.
 *
 * The route takes no input, so the property is about whose billing it
 * opens: a portal session is only ever created for the signed-in user's own
 * Stripe customer, and without one the answer is a 404 that never reaches
 * Stripe.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import fc from "fast-check";

const mockGetCurrentUser = vi.fn();
const mockFindUnique = vi.fn();
const mockCreateBillingPortalSession = vi.fn();

vi.mock("@/lib/rate-limit", () => ({
  withRateLimit: async () => ({ allowed: true, response: null }),
  RATE_LIMITS: {
    billingPortal: { limit: 5, window: 60, identifier: "billing-portal" },
  },
}));

vi.mock("@/lib/auth", () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock("@/lib/stripe", () => ({
  createBillingPortalSession: (...args: unknown[]) =>
    mockCreateBillingPortalSession(...args),
  isStripeConfigured: () => true,
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    subscription: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
    },
  },
}));

vi.mock("@/lib/logger", () => ({
  createLogger: () => ({
    info: () => {},
    warn: () => {},
    error: () => {},
    debug: () => {},
  }),
}));

beforeEach(() => {
  mockCreateBillingPortalSession.mockResolvedValue({
    url: "https://billing.stripe.com/session/bps_test",
  });
});

describe("POST /api/billing-portal (property)", () => {
  it("opens a portal only for the signed-in user's own customer", async () => {
    const { POST } = await import("@/app/api/billing-portal/route");

    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1 }),
        fc.option(
          fc.record({
            customerId: fc.option(fc.string(), { nil: null }),
          }),
          { nil: null },
        ),
        async (userId, row) => {
          mockGetCurrentUser.mockResolvedValue({ id: userId, email: "a@b.c" });
          mockFindUnique.mockReset();
          mockFindUnique.mockResolvedValue(row);
          mockCreateBillingPortalSession.mockClear();

          const response = await POST(
            new NextRequest("http://localhost:3000/api/billing-portal", {
              method: "POST",
            }),
          );

          expect(mockFindUnique).toHaveBeenCalledWith(
            expect.objectContaining({ where: { userId } }),
          );
          if (row?.customerId) {
            expect(response.status).toBe(200);
            expect(mockCreateBillingPortalSession).toHaveBeenCalledTimes(1);
            expect(mockCreateBillingPortalSession.mock.calls[0]![0]).toBe(
              row.customerId,
            );
          } else {
            expect(response.status).toBe(404);
            expect(mockCreateBillingPortalSession).not.toHaveBeenCalled();
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
