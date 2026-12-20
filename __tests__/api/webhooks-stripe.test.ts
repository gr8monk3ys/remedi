/**
 * Tests for /api/webhooks/stripe route
 *
 * Tests Stripe webhook event handling:
 * - Signature verification
 * - Checkout session completed
 * - Subscription created/updated/deleted
 * - Invoice payment succeeded/failed
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { sendSubscriptionConfirmation } from "@/lib/email";
import {
  mockStripeSession,
  mockStripeSubscription,
  mockStripeInvoice,
  mockSubscription,
} from "../mocks";

// Mock headers
const mockHeaders = vi.fn();
vi.mock("next/headers", () => ({
  headers: () => mockHeaders(),
}));

// Mock Stripe
const mockConstructEvent = vi.fn();
const mockRetrieve = vi.fn();

vi.mock("@/lib/stripe", () => ({
  stripe: {
    webhooks: {
      constructEvent: mockConstructEvent,
    },
    subscriptions: {
      retrieve: mockRetrieve,
    },
  },
  getPlanByPriceId: vi.fn((priceId: string) => {
    if (priceId.includes("basic")) return "basic";
    if (priceId.includes("premium")) return "premium";
    return null;
  }),
  PLANS: {
    free: { name: "Free", price: 0 },
    basic: { name: "Basic", price: 9.99, yearlyPrice: 99 },
    premium: { name: "Premium", price: 19.99, yearlyPrice: 199 },
  },
  extractBillingPeriod: vi.fn().mockReturnValue({
    currentPeriodStart: new Date("2024-01-01"),
    currentPeriodEnd: new Date("2024-02-01"),
  }),
}));

// Mock the lib/db domain functions the route calls (route DB access is
// routed entirely through lib/db, never through prisma/@prisma/client
// directly — see issue #77).
const mockFindUnique = vi.fn();
const mockUpsert = vi.fn();
const mockUpdate = vi.fn();
const mockWebhookStatusUpsert = vi.fn().mockResolvedValue({});
const mockUserFindUnique = vi.fn().mockResolvedValue(null);
const mockUserUpdate = vi.fn().mockResolvedValue({});
const mockWebhookEventUpsert = vi
  .fn()
  .mockResolvedValue({ id: "dlq_123", attempts: 1 });
const mockWebhookEventUpdate = vi.fn().mockResolvedValue({});

vi.mock("@/lib/db", () => ({
  findSubscriptionByStripeId: (...args: unknown[]) => mockFindUnique(...args),
  findSubscriptionByUserId: (...args: unknown[]) => mockFindUnique(...args),
  upsertSubscriptionForCheckout: (userId: string, data: unknown) =>
    mockUpsert({ where: { userId }, create: { userId, ...(data as object) } }),
  markUserTrialUsed: (
    userId: string,
    trial: { trialStartDate?: Date; trialEndDate?: Date },
  ) =>
    mockUserUpdate({
      where: { id: userId },
      data: {
        hasUsedTrial: true,
        ...(trial.trialStartDate && { trialStartDate: trial.trialStartDate }),
        ...(trial.trialEndDate && { trialEndDate: trial.trialEndDate }),
      },
    }),
  updateSubscriptionFromStripe: (id: string, data: unknown) =>
    mockUpdate({ where: { id }, data }),
  downgradeSubscriptionToFree: (id: string) =>
    mockUpdate({
      where: { id },
      data: { plan: "free", status: "cancelled" },
    }),
  setSubscriptionStatus: (id: string, status: string) =>
    mockUpdate({ where: { id }, data: { status } }),
  getUserContactInfo: (...args: unknown[]) => mockUserFindUnique(...args),
  recordWebhookEventAttempt: (event: {
    id: string;
    type: string;
    payload: unknown;
  }) =>
    mockWebhookEventUpsert({
      where: { stripeEventId: event.id },
      create: {
        stripeEventId: event.id,
        type: event.type,
        payload: event.payload,
        status: "pending",
        attempts: 1,
      },
      update: {
        status: "pending",
        attempts: { increment: 1 },
        lastError: null,
      },
      select: { id: true, attempts: true },
    }),
  markWebhookEventProcessed: (id: string) =>
    mockWebhookEventUpdate({
      where: { id },
      data: { status: "processed", processedAt: new Date() },
    }),
  markWebhookEventFailed: (id: string, lastError: string) =>
    mockWebhookEventUpdate({
      where: { id },
      data: { status: "failed", lastError },
    }),
  recordWebhookReceived: (...args: unknown[]) =>
    mockWebhookStatusUpsert(...args),
}));

// Mock logger
vi.mock("@/lib/logger", () => ({
  createLogger: vi.fn(() => ({
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  })),
}));

// Mock email service
vi.mock("@/lib/email", () => ({
  sendSubscriptionConfirmation: vi.fn().mockResolvedValue({ success: true }),
  sendSubscriptionCancelled: vi.fn().mockResolvedValue({ success: true }),
}));

// Import module with mock env vars
beforeEach(() => {
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test_secret");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_key");

  // Default: return valid signature header
  mockHeaders.mockResolvedValue({
    get: (name: string) =>
      name === "stripe-signature" ? "test_signature" : null,
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("/api/webhooks/stripe", () => {
  describe("POST /api/webhooks/stripe", () => {
    it("should return 400 when signature is missing", async () => {
      // Override headers to return null signature
      mockHeaders.mockResolvedValueOnce({
        get: () => null,
      });

      const { POST } = await import("@/app/api/webhooks/stripe/route");

      const request = new NextRequest(
        "http://localhost:3000/api/webhooks/stripe",
        {
          method: "POST",
          body: JSON.stringify({}),
        },
      );

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(400);
      expect(json.error).toContain("signature");
    });

    it("should return 400 when signature verification fails", async () => {
      mockConstructEvent.mockImplementation(() => {
        throw new Error("Invalid signature");
      });

      const { POST } = await import("@/app/api/webhooks/stripe/route");

      const request = new NextRequest(
        "http://localhost:3000/api/webhooks/stripe",
        {
          method: "POST",
          body: "test body",
        },
      );

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(400);
      expect(json.error).toContain("Invalid signature");
    });

    describe("checkout.session.completed", () => {
      it("should create subscription when checkout completes", async () => {
        mockConstructEvent.mockReturnValue({
          type: "checkout.session.completed",
          data: { object: mockStripeSession },
        });

        mockFindUnique.mockResolvedValue(null);
        mockRetrieve.mockResolvedValue(mockStripeSubscription);
        mockUpsert.mockResolvedValue(mockSubscription);

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const request = new NextRequest(
          "http://localhost:3000/api/webhooks/stripe",
          {
            method: "POST",
            body: JSON.stringify({}),
          },
        );

        const response = await POST(request);
        const json = await response.json();

        expect(response.status).toBe(200);
        expect(json.received).toBe(true);
        expect(mockUpsert).toHaveBeenCalled();
      });

      // A subscription that has never produced a paid invoice must not land
      // on "active": every entitlement check keys off that one field.
      it("records a Stripe-native trial as trialing, and burns the free trial", async () => {
        mockConstructEvent.mockReturnValue({
          type: "checkout.session.completed",
          data: { object: mockStripeSession },
        });
        mockFindUnique.mockResolvedValue(null);
        mockRetrieve.mockResolvedValue({
          ...mockStripeSubscription,
          status: "trialing",
          trial_start: 1_700_000_000,
          trial_end: 1_700_604_800,
        });
        mockUpsert.mockResolvedValue(mockSubscription);

        const { POST } = await import("@/app/api/webhooks/stripe/route");
        const response = await POST(
          new NextRequest("http://localhost:3000/api/webhooks/stripe", {
            method: "POST",
            body: JSON.stringify({}),
          }),
        );

        expect(response.status).toBe(200);
        expect(mockUpsert).toHaveBeenCalledWith(
          expect.objectContaining({
            create: expect.objectContaining({ status: "trialing" }),
          }),
        );
        // The checkout path used to grant trial_period_days while leaving
        // hasUsedTrial false, so the trial could be taken again and again.
        expect(mockUserUpdate).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ hasUsedTrial: true }),
          }),
        );
      });

      it("does not mark an incomplete subscription active", async () => {
        mockConstructEvent.mockReturnValue({
          type: "checkout.session.completed",
          data: { object: mockStripeSession },
        });
        mockFindUnique.mockResolvedValue(null);
        mockRetrieve.mockResolvedValue({
          ...mockStripeSubscription,
          status: "incomplete",
        });
        mockUpsert.mockResolvedValue(mockSubscription);

        const { POST } = await import("@/app/api/webhooks/stripe/route");
        await POST(
          new NextRequest("http://localhost:3000/api/webhooks/stripe", {
            method: "POST",
            body: JSON.stringify({}),
          }),
        );

        // SCA never completed: no payment, so no entitlement.
        expect(mockUpsert).toHaveBeenCalledWith(
          expect.objectContaining({
            create: expect.objectContaining({ status: "expired" }),
          }),
        );
      });

      it("should skip if subscription already processed", async () => {
        mockConstructEvent.mockReturnValue({
          type: "checkout.session.completed",
          data: { object: mockStripeSession },
        });

        mockFindUnique.mockResolvedValue({
          ...mockSubscription,
          status: "active",
        });

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const request = new NextRequest(
          "http://localhost:3000/api/webhooks/stripe",
          {
            method: "POST",
            body: JSON.stringify({}),
          },
        );

        const response = await POST(request);

        expect(response.status).toBe(200);
        expect(mockRetrieve).not.toHaveBeenCalled();
      });

      it("should handle missing userId in session metadata", async () => {
        mockConstructEvent.mockReturnValue({
          type: "checkout.session.completed",
          data: {
            object: {
              ...mockStripeSession,
              metadata: {},
            },
          },
        });

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const request = new NextRequest(
          "http://localhost:3000/api/webhooks/stripe",
          {
            method: "POST",
            body: JSON.stringify({}),
          },
        );

        const response = await POST(request);

        expect(response.status).toBe(200);
        expect(mockUpsert).not.toHaveBeenCalled();
      });
    });

    // The first paid subscription gets two courtesy side effects: a personal
    // note on the confirmation email (behind CUSTOMER_WELCOME_ENABLED) and a
    // row on the Customers sheet. Neither may change the webhook's response.
    describe("first paid subscription", () => {
      const mockSend = vi.mocked(sendSubscriptionConfirmation);
      const mockFetch = vi.fn();
      const paidSession = {
        ...mockStripeSession,
        amount_total: 1900,
        currency: "usd",
      };

      beforeEach(() => {
        mockFetch.mockResolvedValue({ ok: true, status: 200 });
        vi.stubGlobal("fetch", mockFetch);
        mockConstructEvent.mockReturnValue({
          id: "evt_first_paid",
          type: "checkout.session.completed",
          data: { object: paidSession },
        });
        mockFindUnique.mockResolvedValue(null);
        mockRetrieve.mockResolvedValue(mockStripeSubscription);
        mockUpsert.mockResolvedValue(mockSubscription);
        mockUserFindUnique.mockResolvedValue({
          email: "alice@example.com",
          name: "Alice Smith",
        });
      });

      afterEach(() => {
        vi.unstubAllGlobals();
      });

      async function post() {
        const { POST } = await import("@/app/api/webhooks/stripe/route");
        return POST(
          new NextRequest("http://localhost:3000/api/webhooks/stripe", {
            method: "POST",
            body: JSON.stringify({}),
          }),
        );
      }

      it("sends today's confirmation, with no note, while the flag is off", async () => {
        const response = await post();

        expect(response.status).toBe(200);
        expect(mockSend).toHaveBeenCalledTimes(1);
        expect(mockSend.mock.calls[0]?.[1]).not.toHaveProperty("founderNote");
        expect(mockFetch).not.toHaveBeenCalled();
      });

      it("adds the founder note, by first name, when the flag is on", async () => {
        vi.stubEnv("CUSTOMER_WELCOME_ENABLED", "true");

        await post();

        expect(mockSend).toHaveBeenCalledTimes(1);
        expect(mockSend.mock.calls[0]?.[0]).toBe("alice@example.com");
        expect(mockSend.mock.calls[0]?.[1]).toMatchObject({
          founderNote: { firstName: "Alice" },
        });
      });

      it("greets the customer as 'there' when no name is on file", async () => {
        vi.stubEnv("CUSTOMER_WELCOME_ENABLED", "true");
        mockUserFindUnique.mockResolvedValue({
          email: "anon@example.com",
          name: null,
        });

        await post();

        expect(mockSend.mock.calls[0]?.[1]).toMatchObject({
          founderNote: { firstName: "there" },
        });
      });

      it("leaves the note off for a customer who has paid before", async () => {
        vi.stubEnv("CUSTOMER_WELCOME_ENABLED", "true");
        vi.stubEnv("CUSTOMERS_SHEET_WEBHOOK_URL", "https://sheet.example/hook");
        // Lookup by Stripe id: none. Lookup by user: a cancelled paid plan.
        mockFindUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({
          ...mockSubscription,
          plan: "free",
          stripeSubscriptionId: null,
          cancelledAt: new Date("2025-01-01"),
        });

        await post();

        expect(mockSend).toHaveBeenCalledTimes(1);
        expect(mockSend.mock.calls[0]?.[1]).not.toHaveProperty("founderNote");
        expect(mockFetch).not.toHaveBeenCalled();
      });

      it("leaves the note off for a trial, which has not paid yet", async () => {
        vi.stubEnv("CUSTOMER_WELCOME_ENABLED", "true");
        mockRetrieve.mockResolvedValue({
          ...mockStripeSubscription,
          status: "trialing",
        });

        await post();

        expect(mockSend.mock.calls[0]?.[1]).not.toHaveProperty("founderNote");
      });

      it("sends nothing on a replay of the same event", async () => {
        vi.stubEnv("CUSTOMER_WELCOME_ENABLED", "true");
        vi.stubEnv("CUSTOMERS_SHEET_WEBHOOK_URL", "https://sheet.example/hook");
        mockWebhookEventUpsert.mockResolvedValueOnce({
          id: "dlq_123",
          attempts: 2,
        });

        const response = await post();

        expect(response.status).toBe(200);
        expect(mockSend).not.toHaveBeenCalled();
        expect(mockFetch).not.toHaveBeenCalled();
      });

      it("posts one row, with the token, to the Customers sheet", async () => {
        vi.stubEnv("CUSTOMERS_SHEET_WEBHOOK_URL", "https://sheet.example/hook");
        vi.stubEnv("CUSTOMERS_SHEET_TOKEN", "sheet-token");

        await post();

        expect(mockFetch).toHaveBeenCalledTimes(1);
        const [url, init] = mockFetch.mock.calls[0] ?? [];
        expect(url).toBe("https://sheet.example/hook");
        expect(init.method).toBe("POST");
        const row = JSON.parse(init.body);
        expect(row).toMatchObject({
          token: "sheet-token",
          app: "Remedi",
          name: "Alice Smith",
          email: "alice@example.com",
          plan: "Basic",
          amount: "19.00",
          currency: "USD",
          stripeCustomerId: "cus_stripe_123",
        });
        expect(new Date(row.date).toISOString()).toBe(row.date);
      });

      it("still returns 200 and marks the event processed when Resend and the sheet both throw", async () => {
        vi.stubEnv("CUSTOMER_WELCOME_ENABLED", "true");
        vi.stubEnv("CUSTOMERS_SHEET_WEBHOOK_URL", "https://sheet.example/hook");
        mockSend.mockRejectedValueOnce(new Error("Resend down"));
        mockFetch.mockRejectedValueOnce(new Error("sheet down"));

        const response = await post();

        expect(response.status).toBe(200);
        expect(mockFetch).toHaveBeenCalledTimes(1);
        expect(mockWebhookEventUpdate).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ status: "processed" }),
          }),
        );
      });
    });

    describe("customer.subscription.updated", () => {
      it("should update subscription status", async () => {
        mockConstructEvent.mockReturnValue({
          type: "customer.subscription.updated",
          data: {
            object: {
              ...mockStripeSubscription,
              status: "active",
            },
          },
        });

        mockFindUnique.mockResolvedValue(mockSubscription);
        mockUpdate.mockResolvedValue(mockSubscription);

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const request = new NextRequest(
          "http://localhost:3000/api/webhooks/stripe",
          {
            method: "POST",
            body: JSON.stringify({}),
          },
        );

        const response = await POST(request);

        expect(response.status).toBe(200);
        expect(mockUpdate).toHaveBeenCalled();
      });

      it("should handle cancelled subscription status", async () => {
        mockConstructEvent.mockReturnValue({
          type: "customer.subscription.updated",
          data: {
            object: {
              ...mockStripeSubscription,
              status: "canceled",
              canceled_at: Math.floor(Date.now() / 1000),
            },
          },
        });

        mockFindUnique.mockResolvedValue(mockSubscription);
        mockUpdate.mockResolvedValue({
          ...mockSubscription,
          status: "cancelled",
        });

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const request = new NextRequest(
          "http://localhost:3000/api/webhooks/stripe",
          {
            method: "POST",
            body: JSON.stringify({}),
          },
        );

        const response = await POST(request);

        expect(response.status).toBe(200);
      });

      // The billing portal schedules a period-end cancellation with
      // `cancel_at`, leaving `cancel_at_period_end` false.
      it("records a portal cancellation scheduled via cancel_at", async () => {
        const periodEnd = Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60;
        mockConstructEvent.mockReturnValue({
          type: "customer.subscription.updated",
          data: {
            object: {
              ...mockStripeSubscription,
              status: "active",
              cancel_at_period_end: false,
              cancel_at: periodEnd,
              canceled_at: Math.floor(Date.now() / 1000),
            },
          },
        });

        mockFindUnique.mockResolvedValue(mockSubscription);
        mockUpdate.mockResolvedValue(mockSubscription);

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const response = await POST(
          new NextRequest("http://localhost:3000/api/webhooks/stripe", {
            method: "POST",
            body: JSON.stringify({}),
          }),
        );

        expect(response.status).toBe(200);
        expect(mockUpdate).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ cancelAtPeriodEnd: true }),
          }),
        );
      });

      it("should handle past_due subscription status", async () => {
        mockConstructEvent.mockReturnValue({
          type: "customer.subscription.updated",
          data: {
            object: {
              ...mockStripeSubscription,
              status: "past_due",
            },
          },
        });

        mockFindUnique.mockResolvedValue(mockSubscription);
        mockUpdate.mockResolvedValue({
          ...mockSubscription,
          status: "expired",
        });

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const request = new NextRequest(
          "http://localhost:3000/api/webhooks/stripe",
          {
            method: "POST",
            body: JSON.stringify({}),
          },
        );

        const response = await POST(request);

        expect(response.status).toBe(200);
      });

      it("should handle subscription not found in database", async () => {
        mockConstructEvent.mockReturnValue({
          type: "customer.subscription.updated",
          data: { object: mockStripeSubscription },
        });

        mockFindUnique.mockResolvedValue(null);

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const request = new NextRequest(
          "http://localhost:3000/api/webhooks/stripe",
          {
            method: "POST",
            body: JSON.stringify({}),
          },
        );

        const response = await POST(request);

        expect(response.status).toBe(200);
        expect(mockUpdate).not.toHaveBeenCalled();
      });
    });

    describe("customer.subscription.deleted", () => {
      it("should downgrade to free plan when subscription deleted", async () => {
        mockConstructEvent.mockReturnValue({
          type: "customer.subscription.deleted",
          data: { object: mockStripeSubscription },
        });

        mockFindUnique.mockResolvedValue(mockSubscription);
        mockUpdate.mockResolvedValue({
          ...mockSubscription,
          plan: "free",
          status: "cancelled",
        });

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const request = new NextRequest(
          "http://localhost:3000/api/webhooks/stripe",
          {
            method: "POST",
            body: JSON.stringify({}),
          },
        );

        const response = await POST(request);

        expect(response.status).toBe(200);
        expect(mockUpdate).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              plan: "free",
              status: "cancelled",
            }),
          }),
        );
      });

      it("should handle subscription not found", async () => {
        mockConstructEvent.mockReturnValue({
          type: "customer.subscription.deleted",
          data: { object: mockStripeSubscription },
        });

        mockFindUnique.mockResolvedValue(null);

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const request = new NextRequest(
          "http://localhost:3000/api/webhooks/stripe",
          {
            method: "POST",
            body: JSON.stringify({}),
          },
        );

        const response = await POST(request);

        expect(response.status).toBe(200);
        expect(mockUpdate).not.toHaveBeenCalled();
      });
    });

    describe("invoice.payment_succeeded", () => {
      it("should update subscription status to active on successful payment", async () => {
        mockConstructEvent.mockReturnValue({
          type: "invoice.payment_succeeded",
          data: { object: mockStripeInvoice },
        });

        mockFindUnique.mockResolvedValue(mockSubscription);
        mockUpdate.mockResolvedValue({ ...mockSubscription, status: "active" });

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const request = new NextRequest(
          "http://localhost:3000/api/webhooks/stripe",
          {
            method: "POST",
            body: JSON.stringify({}),
          },
        );

        const response = await POST(request);

        expect(response.status).toBe(200);
        expect(mockUpdate).toHaveBeenCalledWith(
          expect.objectContaining({
            data: { status: "active" },
          }),
        );
      });

      it("should handle invoice without subscription", async () => {
        mockConstructEvent.mockReturnValue({
          type: "invoice.payment_succeeded",
          data: {
            object: {
              ...mockStripeInvoice,
              parent: null,
            },
          },
        });

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const request = new NextRequest(
          "http://localhost:3000/api/webhooks/stripe",
          {
            method: "POST",
            body: JSON.stringify({}),
          },
        );

        const response = await POST(request);

        expect(response.status).toBe(200);
        expect(mockUpdate).not.toHaveBeenCalled();
      });
    });

    describe("invoice.payment_failed", () => {
      it("should update subscription status to expired on failed payment", async () => {
        mockConstructEvent.mockReturnValue({
          type: "invoice.payment_failed",
          data: { object: mockStripeInvoice },
        });

        mockFindUnique.mockResolvedValue(mockSubscription);
        mockUpdate.mockResolvedValue({
          ...mockSubscription,
          status: "expired",
        });

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const request = new NextRequest(
          "http://localhost:3000/api/webhooks/stripe",
          {
            method: "POST",
            body: JSON.stringify({}),
          },
        );

        const response = await POST(request);

        expect(response.status).toBe(200);
        expect(mockUpdate).toHaveBeenCalledWith(
          expect.objectContaining({
            data: { status: "expired" },
          }),
        );
      });
    });

    describe("DLQ (WebhookEvent) behavior", () => {
      it("should mark event as processed on success", async () => {
        mockConstructEvent.mockReturnValue({
          type: "customer.created", // unhandled but valid
          data: { object: {} },
        });

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const request = new NextRequest(
          "http://localhost:3000/api/webhooks/stripe",
          { method: "POST", body: JSON.stringify({}) },
        );

        await POST(request);

        expect(mockWebhookEventUpsert).toHaveBeenCalledWith(
          expect.objectContaining({
            create: expect.objectContaining({ status: "pending", attempts: 1 }),
          }),
        );
        expect(mockWebhookEventUpdate).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              status: "processed",
              processedAt: expect.any(Date),
            }),
          }),
        );
      });

      it("should mark event as failed and still return 200 when handler throws", async () => {
        mockConstructEvent.mockReturnValue({
          type: "customer.subscription.updated",
          data: {
            object: { id: "sub_test", metadata: {}, items: { data: [] } },
          },
        });
        // Force handler to throw
        mockFindUnique.mockRejectedValue(new Error("DB unavailable"));

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const request = new NextRequest(
          "http://localhost:3000/api/webhooks/stripe",
          { method: "POST", body: JSON.stringify({}) },
        );

        const response = await POST(request);
        const json = await response.json();

        expect(response.status).toBe(200);
        expect(json.received).toBe(true);
        expect(mockWebhookEventUpdate).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              status: "failed",
              lastError: "DB unavailable",
            }),
          }),
        );
      });

      it("should increment attempts on duplicate event replay", async () => {
        mockConstructEvent.mockReturnValue({
          type: "customer.created",
          data: { object: {} },
        });
        // Simulate Stripe replaying the same event — upsert's update path runs
        mockWebhookEventUpsert.mockResolvedValueOnce({
          id: "dlq_123",
          attempts: 2,
        });

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const request = new NextRequest(
          "http://localhost:3000/api/webhooks/stripe",
          { method: "POST", body: JSON.stringify({}) },
        );

        await POST(request);

        expect(mockWebhookEventUpsert).toHaveBeenCalledWith(
          expect.objectContaining({
            update: expect.objectContaining({
              attempts: { increment: 1 },
            }),
          }),
        );
      });

      it("should proceed with handler even if DLQ write fails", async () => {
        mockConstructEvent.mockReturnValue({
          type: "customer.created",
          data: { object: {} },
        });
        // DLQ table unavailable
        mockWebhookEventUpsert.mockRejectedValueOnce(
          new Error("DLQ unavailable"),
        );

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const request = new NextRequest(
          "http://localhost:3000/api/webhooks/stripe",
          { method: "POST", body: JSON.stringify({}) },
        );

        const response = await POST(request);

        // Fail-open: handler still runs and returns 200
        expect(response.status).toBe(200);
      });
    });

    describe("Unhandled events", () => {
      it("should acknowledge unhandled event types", async () => {
        mockConstructEvent.mockReturnValue({
          type: "customer.created",
          data: { object: {} },
        });

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const request = new NextRequest(
          "http://localhost:3000/api/webhooks/stripe",
          {
            method: "POST",
            body: JSON.stringify({}),
          },
        );

        const response = await POST(request);
        const json = await response.json();

        expect(response.status).toBe(200);
        expect(json.received).toBe(true);
      });
    });

    describe("Error handling", () => {
      it("should return 400 on signature verification errors", async () => {
        // When constructEvent throws, it means signature verification failed
        mockConstructEvent.mockImplementation(() => {
          throw new Error("Signature verification failed");
        });

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const request = new NextRequest(
          "http://localhost:3000/api/webhooks/stripe",
          {
            method: "POST",
            body: JSON.stringify({}),
          },
        );

        const response = await POST(request);
        const json = await response.json();

        // Signature verification errors return 400
        expect(response.status).toBe(400);
        expect(json.error).toContain("Invalid signature");
      });

      it("should return 200 and store failed event in DLQ when handler throws", async () => {
        mockConstructEvent.mockReturnValue({
          type: "checkout.session.completed",
          data: { object: mockStripeSession },
        });

        mockFindUnique.mockResolvedValue(null);
        mockRetrieve.mockResolvedValue(mockStripeSubscription);
        // Simulate a DB error mid-handler
        mockUpsert.mockRejectedValue(new Error("Database error"));

        const { POST } = await import("@/app/api/webhooks/stripe/route");

        const request = new NextRequest(
          "http://localhost:3000/api/webhooks/stripe",
          {
            method: "POST",
            body: JSON.stringify({}),
          },
        );

        const response = await POST(request);

        // Handler errors are caught by the DLQ — webhook returns 200 so
        // Stripe stops retrying. The event is stored with status="failed"
        // for manual replay via WHERE status='failed' query.
        expect(response.status).toBe(200);
        expect(mockWebhookEventUpdate).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ status: "failed" }),
          }),
        );
      });
    });
  });
});
