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
const mockChargeRetrieve = vi.fn();
const mockInvoicePaymentsList = vi.fn();
const mockInvoiceRetrieve = vi.fn();

vi.mock("@/lib/stripe", () => ({
  stripe: {
    webhooks: {
      constructEvent: mockConstructEvent,
    },
    subscriptions: {
      retrieve: mockRetrieve,
    },
    charges: { retrieve: mockChargeRetrieve },
    invoicePayments: { list: mockInvoicePaymentsList },
    invoices: { retrieve: mockInvoiceRetrieve },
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
const mockClaimWebhookEvent = vi.fn();
const mockRevokeAccess = vi.fn().mockResolvedValue({});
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
  revokeSubscriptionAccess: (...args: unknown[]) => mockRevokeAccess(...args),
  getUserContactInfo: (...args: unknown[]) => mockUserFindUnique(...args),
  claimWebhookEvent: (event: { id: string; type: string; payload: unknown }) =>
    mockClaimWebhookEvent(event),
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

  // Default: every event is a first delivery.
  mockClaimWebhookEvent.mockResolvedValue({
    claimed: true,
    id: "dlq_123",
    attempts: 1,
  });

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
        mockClaimWebhookEvent.mockResolvedValueOnce({
          claimed: true,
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
        mockRetrieve.mockResolvedValue({
          ...mockStripeSubscription,
          status: "active",
        });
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
        mockRetrieve.mockResolvedValue({
          ...mockStripeSubscription,
          status: "canceled",
          canceled_at: Math.floor(Date.now() / 1000),
        });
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
        mockRetrieve.mockResolvedValue({
          ...mockStripeSubscription,
          status: "active",
          cancel_at_period_end: false,
          cancel_at: periodEnd,
          canceled_at: Math.floor(Date.now() / 1000),
        });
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
        mockRetrieve.mockResolvedValue({
          ...mockStripeSubscription,
          status: "past_due",
        });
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
        // What Stripe answers for a deleted subscription.
        mockRetrieve.mockResolvedValue({
          ...mockStripeSubscription,
          status: "canceled",
        });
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
        mockRetrieve.mockResolvedValue({
          ...mockStripeSubscription,
          status: "active",
        });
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
        // The status comes from Stripe's live subscription, not the invoice.
        expect(mockRetrieve).toHaveBeenCalledWith("sub_stripe_123");
        expect(mockUpdate).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ status: "active" }),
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
        // A failed renewal leaves the subscription past_due in Stripe.
        mockRetrieve.mockResolvedValue({
          ...mockStripeSubscription,
          status: "past_due",
        });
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
            data: expect.objectContaining({ status: "expired" }),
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

        expect(mockClaimWebhookEvent).toHaveBeenCalledWith(
          expect.objectContaining({ type: "customer.created" }),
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
            object: {
              id: "sub_test",
              status: "active",
              metadata: {},
              items: { data: [] },
            },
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

      it("skips an event id that was already processed", async () => {
        mockConstructEvent.mockReturnValue({
          id: "evt_done",
          type: "checkout.session.completed",
          data: { object: mockStripeSession },
        });
        mockClaimWebhookEvent.mockResolvedValueOnce({
          claimed: false,
          status: "processed",
        });

        const { POST } = await import("@/app/api/webhooks/stripe/route");
        const response = await POST(
          new NextRequest("http://localhost:3000/api/webhooks/stripe", {
            method: "POST",
            body: JSON.stringify({}),
          }),
        );
        const json = await response.json();

        expect(response.status).toBe(200);
        expect(json).toEqual({ received: true, duplicate: true });
        expect(mockFindUnique).not.toHaveBeenCalled();
        expect(mockRetrieve).not.toHaveBeenCalled();
        expect(mockUpsert).not.toHaveBeenCalled();
        expect(mockWebhookEventUpdate).not.toHaveBeenCalled();
      });

      it("answers 409 while another delivery of the event is in flight", async () => {
        mockConstructEvent.mockReturnValue({
          id: "evt_busy",
          type: "checkout.session.completed",
          data: { object: mockStripeSession },
        });
        mockClaimWebhookEvent.mockResolvedValueOnce({
          claimed: false,
          status: "pending",
        });

        const { POST } = await import("@/app/api/webhooks/stripe/route");
        const response = await POST(
          new NextRequest("http://localhost:3000/api/webhooks/stripe", {
            method: "POST",
            body: JSON.stringify({}),
          }),
        );

        // Non-2xx: Stripe redelivers later, by when the first has finished.
        expect(response.status).toBe(409);
        expect(mockFindUnique).not.toHaveBeenCalled();
        expect(mockUpsert).not.toHaveBeenCalled();
      });

      it("answers 500 without running the handler when the ledger is unavailable", async () => {
        mockConstructEvent.mockReturnValue({
          id: "evt_x",
          type: "checkout.session.completed",
          data: { object: mockStripeSession },
        });
        mockClaimWebhookEvent.mockRejectedValueOnce(
          new Error("DLQ unavailable"),
        );

        const { POST } = await import("@/app/api/webhooks/stripe/route");
        const response = await POST(
          new NextRequest("http://localhost:3000/api/webhooks/stripe", {
            method: "POST",
            body: JSON.stringify({}),
          }),
        );

        // Without a ledger row a repeat cannot be told from a first
        // delivery, so nothing runs and Stripe retries.
        expect(response.status).toBe(500);
        expect(mockFindUnique).not.toHaveBeenCalled();
        expect(mockUpsert).not.toHaveBeenCalled();
      });
    });

    describe("live state, not the payload", () => {
      const post = async () => {
        const { POST } = await import("@/app/api/webhooks/stripe/route");
        return POST(
          new NextRequest("http://localhost:3000/api/webhooks/stripe", {
            method: "POST",
            body: JSON.stringify({}),
          }),
        );
      };
      const emails = async () => import("@/lib/email");

      it("a late update never re-grants an unlinked row once Stripe says canceled", async () => {
        // The row was unlinked by the deletion; the payload is from before it.
        mockConstructEvent.mockReturnValue({
          id: "evt_late",
          type: "customer.subscription.updated",
          data: { object: { ...mockStripeSubscription, status: "active" } },
        });
        mockFindUnique.mockImplementation(async (key: string) =>
          key === "sub_stripe_123"
            ? null
            : {
                ...mockSubscription,
                stripeSubscriptionId: null,
                plan: "free",
                status: "cancelled",
              },
        );
        mockRetrieve.mockResolvedValue({
          ...mockStripeSubscription,
          status: "canceled",
        });

        const response = await post();

        expect(response.status).toBe(200);
        expect(mockUpdate).not.toHaveBeenCalled();
        expect(mockUpsert).not.toHaveBeenCalled();
      });

      it("an update whose subscription has since been canceled downgrades the linked row", async () => {
        mockConstructEvent.mockReturnValue({
          id: "evt_old",
          type: "customer.subscription.updated",
          data: { object: { ...mockStripeSubscription, status: "active" } },
        });
        mockFindUnique.mockResolvedValue(mockSubscription);
        mockUserFindUnique.mockResolvedValue({
          email: "a@example.com",
          name: "A",
        });
        mockRetrieve.mockResolvedValue({
          ...mockStripeSubscription,
          status: "canceled",
        });

        const response = await post();

        expect(response.status).toBe(200);
        expect(mockUpdate).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              plan: "free",
              status: "cancelled",
            }),
          }),
        );
        expect(
          vi.mocked((await emails()).sendSubscriptionCancelled),
        ).toHaveBeenCalledTimes(1);
      });

      it("a plan switched in the portal lands on the live price, whatever the payload says", async () => {
        // An older updated event (still on Basic) arrives after the upgrade.
        mockConstructEvent.mockReturnValue({
          id: "evt_stale_price",
          type: "customer.subscription.updated",
          data: { object: mockStripeSubscription },
        });
        mockFindUnique.mockResolvedValue(mockSubscription);
        const upgraded = {
          ...mockStripeSubscription,
          items: {
            data: [
              {
                ...mockStripeSubscription.items.data[0]!,
                price: {
                  id: "price_premium_yearly",
                  recurring: { interval: "year" },
                },
              },
            ],
          },
        };
        mockRetrieve.mockResolvedValue(upgraded);

        await post();

        expect(mockUpdate).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              plan: "premium",
              priceId: "price_premium_yearly",
              interval: "year",
            }),
          }),
        );
      });

      it("a paid invoice for a canceled subscription does not set it active", async () => {
        mockConstructEvent.mockReturnValue({
          id: "evt_inv",
          type: "invoice.payment_succeeded",
          data: { object: mockStripeInvoice },
        });
        mockFindUnique.mockResolvedValue(mockSubscription);
        mockRetrieve.mockResolvedValue({
          ...mockStripeSubscription,
          status: "canceled",
        });

        await post();

        for (const [call] of mockUpdate.mock.calls) {
          expect((call as { data: { status?: string } }).data.status).not.toBe(
            "active",
          );
        }
      });

      it.each([
        ["customer.subscription.updated", mockStripeSubscription],
        ["customer.subscription.deleted", mockStripeSubscription],
        ["invoice.payment_succeeded", mockStripeInvoice],
        ["invoice.payment_failed", mockStripeInvoice],
        ["checkout.session.completed", mockStripeSession],
      ])(
        "%s: Stripe unreachable → 500, no writes, ledger marked failed",
        async (type, object) => {
          mockConstructEvent.mockReturnValue({
            id: "evt_down",
            type,
            data: { object },
          });
          mockFindUnique.mockImplementation(async () =>
            type === "checkout.session.completed" ? null : mockSubscription,
          );
          mockRetrieve.mockRejectedValue(new Error("Stripe API down"));

          const response = await post();

          expect(response.status).toBe(500);
          expect(mockUpdate).not.toHaveBeenCalled();
          expect(mockUpsert).not.toHaveBeenCalled();
          expect(mockUserUpdate).not.toHaveBeenCalled();
          expect(mockWebhookEventUpdate).toHaveBeenCalledWith(
            expect.objectContaining({
              data: expect.objectContaining({ status: "failed" }),
            }),
          );
        },
      );

      it.each(["incomplete", "past_due", "unpaid", "paused"])(
        "a checkout whose subscription is %s is linked but not confirmed",
        async (status) => {
          mockConstructEvent.mockReturnValue({
            id: "evt_co",
            type: "checkout.session.completed",
            data: { object: mockStripeSession },
          });
          mockFindUnique.mockResolvedValue(null);
          mockUserFindUnique.mockResolvedValue({
            email: "a@example.com",
            name: "A",
          });
          mockRetrieve.mockResolvedValue({ ...mockStripeSubscription, status });

          await post();

          expect(mockUpsert).toHaveBeenCalled();
          expect(
            vi.mocked((await emails()).sendSubscriptionConfirmation),
          ).not.toHaveBeenCalled();
        },
      );

      it.each(["canceled", "incomplete_expired"])(
        "a checkout handled after its subscription is %s links nothing and confirms nothing",
        async (status) => {
          mockConstructEvent.mockReturnValue({
            id: "evt_co_late",
            type: "checkout.session.completed",
            data: { object: mockStripeSession },
          });
          mockFindUnique.mockResolvedValue(null);
          mockUserFindUnique.mockResolvedValue({
            email: "a@example.com",
            name: "A",
          });
          mockRetrieve.mockResolvedValue({ ...mockStripeSubscription, status });

          const response = await post();

          expect(response.status).toBe(200);
          expect(mockUpsert).not.toHaveBeenCalled();
          expect(
            vi.mocked((await emails()).sendSubscriptionConfirmation),
          ).not.toHaveBeenCalled();
        },
      );

      it("a checkout keeps a cancellation already scheduled in Stripe", async () => {
        mockConstructEvent.mockReturnValue({
          id: "evt_co_cancel",
          type: "checkout.session.completed",
          data: { object: mockStripeSession },
        });
        mockFindUnique.mockResolvedValue(null);
        mockRetrieve.mockResolvedValue({
          ...mockStripeSubscription,
          cancel_at: Math.floor(Date.now() / 1000) + 86_400,
        });

        await post();

        expect(mockUpsert).toHaveBeenCalledWith(
          expect.objectContaining({
            create: expect.objectContaining({ cancelAtPeriodEnd: true }),
          }),
        );
      });
    });

    describe("refunds and disputes", () => {
      // One paid month: invoice in_1 (period ending PERIOD_END) paid by
      // charge ch_1 through payment intent pi_1, for subscription sub_1.
      const PERIOD_END = 1_767_225_600;
      const charge = (overrides: Record<string, unknown> = {}) => ({
        id: "ch_1",
        object: "charge",
        amount: 999,
        amount_refunded: 999,
        refunded: true,
        payment_intent: "pi_1",
        ...overrides,
      });

      const post = async (type: string, object: unknown) => {
        mockConstructEvent.mockReturnValue({
          id: "evt_reversal",
          type,
          data: { object },
        });
        const { POST } = await import("@/app/api/webhooks/stripe/route");
        return POST(
          new NextRequest("http://localhost:3000/api/webhooks/stripe", {
            method: "POST",
            body: "{}",
          }),
        );
      };

      beforeEach(() => {
        mockChargeRetrieve.mockResolvedValue(charge());
        mockInvoicePaymentsList.mockResolvedValue({
          data: [{ invoice: "in_1" }],
        });
        mockInvoiceRetrieve.mockResolvedValue({
          id: "in_1",
          parent: { subscription_details: { subscription: "sub_1" } },
          lines: { data: [{ period: { end: PERIOD_END } }] },
        });
        mockFindUnique.mockResolvedValue({
          ...mockSubscription,
          id: "row_1",
          stripeSubscriptionId: "sub_1",
        });
        mockRetrieve.mockResolvedValue({
          ...mockStripeSubscription,
          id: "sub_1",
          status: "active",
          current_period_end: PERIOD_END,
        });
      });

      it("ends access for the current period on a full refund, without touching Stripe", async () => {
        const response = await post("charge.refunded", charge());

        expect(response.status).toBe(200);
        expect(mockInvoicePaymentsList).toHaveBeenCalledWith({
          payment: { type: "payment_intent", payment_intent: "pi_1" },
          limit: 1,
        });
        expect(mockRevokeAccess).toHaveBeenCalledWith(
          "row_1",
          new Date(PERIOD_END * 1000),
        );
      });

      it("keeps access on a partial refund", async () => {
        mockChargeRetrieve.mockResolvedValue(
          charge({ amount_refunded: 500, refunded: false }),
        );

        const response = await post("charge.refunded", charge());

        expect(response.status).toBe(200);
        expect(mockInvoicePaymentsList).not.toHaveBeenCalled();
        expect(mockRevokeAccess).not.toHaveBeenCalled();
      });

      it("ends access on a lost dispute, and does nothing for one won", async () => {
        const dispute = { id: "dp_1", charge: "ch_1", status: "won" };
        await post("charge.dispute.closed", dispute);
        expect(mockChargeRetrieve).not.toHaveBeenCalled();
        expect(mockRevokeAccess).not.toHaveBeenCalled();

        mockChargeRetrieve.mockResolvedValue(
          charge({ amount_refunded: 0, refunded: false, disputed: true }),
        );
        await post("charge.dispute.closed", { ...dispute, status: "lost" });
        expect(mockRevokeAccess).toHaveBeenCalledWith(
          "row_1",
          new Date(PERIOD_END * 1000),
        );
      });

      it("leaves access alone when the refunded invoice paid an earlier period", async () => {
        mockInvoiceRetrieve.mockResolvedValue({
          id: "in_0",
          parent: { subscription_details: { subscription: "sub_1" } },
          lines: { data: [{ period: { end: PERIOD_END - 30 * 86_400 } }] },
        });

        expect((await post("charge.refunded", charge())).status).toBe(200);
        expect(mockRevokeAccess).not.toHaveBeenCalled();
      });

      it("answers 200 and changes nothing when the charge cannot be linked", async () => {
        mockChargeRetrieve.mockResolvedValue(charge({ payment_intent: null }));
        expect((await post("charge.refunded", charge())).status).toBe(200);

        mockChargeRetrieve.mockResolvedValue(charge());
        mockInvoicePaymentsList.mockResolvedValue({ data: [] });
        expect((await post("charge.refunded", charge())).status).toBe(200);

        mockInvoicePaymentsList.mockResolvedValue({
          data: [{ invoice: "in_1" }],
        });
        mockFindUnique.mockResolvedValue(null);
        expect((await post("charge.refunded", charge())).status).toBe(200);

        expect(mockRevokeAccess).not.toHaveBeenCalled();
        expect(mockUpdate).not.toHaveBeenCalled();
      });

      it("answers 500 with no writes when Stripe cannot be read, so Stripe redelivers", async () => {
        mockChargeRetrieve.mockRejectedValue(new Error("Stripe API down"));

        const response = await post("charge.refunded", charge());

        expect(response.status).toBe(500);
        expect(mockRevokeAccess).not.toHaveBeenCalled();
        expect(mockWebhookEventUpdate).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ status: "failed" }),
          }),
        );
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
