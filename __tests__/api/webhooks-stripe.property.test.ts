/**
 * Property tests for the Stripe webhook handler.
 *
 * Stripe delivers events at least once, so the same event can arrive twice,
 * and a payload with a valid signature can still lack fields a handler reads.
 * The route runs against an in-memory model of the lib/db functions it calls
 * (same semantics as lib/db/subscriptions.ts), so whole sequences of events
 * can be generated and the resulting state checked:
 *
 * - a second delivery of any event changes nothing and sends no email;
 * - whatever happens, a subscription row only ever holds a status and plan
 *   the app understands, and a used trial is never handed back;
 * - a subscription event grants entitlement exactly when Stripe says the
 *   subscription is active or trialing;
 * - a malformed object is refused before any write, lands in the DLQ as
 *   failed, and the route still answers 200 so Stripe stops retrying.
 *
 * Not covered, because the handler does not claim it: ordering. Events carry
 * no ordering check (`event.created` is not compared), so an older
 * `customer.subscription.updated` delivered after a newer one overwrites it.
 * The reconciliation cron is what repairs that.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import fc from "fast-check";
import { subscriptionStatusFor } from "@/lib/subscription-status";
import {
  stripeCheckoutSessionSchema,
  stripeSubscriptionSchema,
} from "@/lib/validations/stripe-webhook";

// ---------------------------------------------------------------------------
// In-memory model
// ---------------------------------------------------------------------------

type SubscriptionRow = {
  id: string;
  userId: string;
  stripeSubscriptionId: string | null;
  customerId: string | null;
  priceId: string | null;
  plan: string;
  status: string;
  interval: string | null;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  startedAt: Date | null;
  expiresAt: Date | null;
  cancelledAt: Date | null;
  cancelAtPeriodEnd: boolean;
};

type UserRow = {
  hasUsedTrial: boolean;
  trialStartDate?: Date;
  trialEndDate?: Date;
};

type StripeSub = Record<string, unknown> & { id: string; status: string };

const db = {
  subscriptions: new Map<string, SubscriptionRow>(),
  users: new Map<string, UserRow>(),
  writes: 0,
  nextId: 0,
  dlq: new Map<string, { status: string; lastError?: string }>(),
};
// What stripe.subscriptions.retrieve answers: Stripe's own current state.
const liveStripe = new Map<string, StripeSub>();
let currentEvent: unknown = null;

const emails = { confirmation: 0, cancelled: 0 };

function resetModel() {
  db.subscriptions.clear();
  db.users.clear();
  db.dlq.clear();
  db.writes = 0;
  db.nextId = 0;
  liveStripe.clear();
  emails.confirmation = 0;
  emails.cancelled = 0;
  for (const userId of USERS) db.users.set(userId, { hasUsedTrial: false });
}

const copy = <T>(row: T | undefined) => (row ? { ...row } : null);

function snapshot() {
  return JSON.stringify({
    subscriptions: [...db.subscriptions.values()].sort((a, b) =>
      a.id.localeCompare(b.id),
    ),
    users: [...db.users.entries()],
  });
}

vi.mock("@/lib/db", () => ({
  findSubscriptionByStripeId: async (stripeSubscriptionId: string) =>
    copy(
      [...db.subscriptions.values()].find(
        (r) => r.stripeSubscriptionId === stripeSubscriptionId,
      ),
    ),
  findSubscriptionByUserId: async (userId: string) =>
    copy([...db.subscriptions.values()].find((r) => r.userId === userId)),
  upsertSubscriptionForCheckout: async (
    userId: string,
    data: Partial<SubscriptionRow>,
  ) => {
    db.writes++;
    const existing = [...db.subscriptions.values()].find(
      (r) => r.userId === userId,
    );
    if (existing) {
      Object.assign(existing, {
        stripeSubscriptionId: data.stripeSubscriptionId,
        customerId: data.customerId,
        priceId: data.priceId,
        plan: data.plan,
        status: data.status,
        interval: data.interval,
        currentPeriodStart: data.currentPeriodStart,
        currentPeriodEnd: data.currentPeriodEnd,
        cancelledAt: null,
        cancelAtPeriodEnd: false,
      });
      return copy(existing);
    }
    const row: SubscriptionRow = {
      id: `row_${db.nextId++}`,
      userId,
      stripeSubscriptionId: null,
      customerId: null,
      priceId: null,
      plan: "free",
      status: "active",
      interval: null,
      currentPeriodStart: null,
      currentPeriodEnd: null,
      startedAt: null,
      expiresAt: null,
      cancelledAt: null,
      cancelAtPeriodEnd: false,
      ...data,
    };
    db.subscriptions.set(row.id, row);
    return copy(row);
  },
  markUserTrialUsed: async (
    userId: string,
    trial: { trialStartDate?: Date; trialEndDate?: Date },
  ) => {
    db.writes++;
    const user = db.users.get(userId) ?? { hasUsedTrial: false };
    db.users.set(userId, {
      ...user,
      hasUsedTrial: true,
      ...(trial.trialStartDate && { trialStartDate: trial.trialStartDate }),
      ...(trial.trialEndDate && { trialEndDate: trial.trialEndDate }),
    });
  },
  updateSubscriptionFromStripe: async (
    id: string,
    data: Partial<SubscriptionRow>,
  ) => {
    db.writes++;
    const row = db.subscriptions.get(id);
    if (!row) throw new Error("Record to update not found");
    Object.assign(row, data);
    return copy(row);
  },
  downgradeSubscriptionToFree: async (id: string) => {
    db.writes++;
    const row = db.subscriptions.get(id);
    if (!row) throw new Error("Record to update not found");
    Object.assign(row, {
      plan: "free",
      status: "cancelled",
      stripeSubscriptionId: null,
      priceId: null,
      currentPeriodStart: null,
      currentPeriodEnd: null,
      expiresAt: new Date(),
      cancelledAt: new Date(),
    });
    return copy(row);
  },
  setSubscriptionStatus: async (id: string, status: string) => {
    db.writes++;
    const row = db.subscriptions.get(id);
    if (!row) throw new Error("Record to update not found");
    row.status = status;
    return copy(row);
  },
  getUserContactInfo: async (userId: string) => ({
    email: `${userId}@example.com`,
    name: userId,
  }),
  recordWebhookEventAttempt: async (event: { id: string }) => {
    db.dlq.set(event.id, { status: "pending" });
    return { id: event.id, attempts: 1 };
  },
  markWebhookEventProcessed: async (id: string) => {
    db.dlq.set(id, { status: "processed" });
  },
  markWebhookEventFailed: async (id: string, lastError: string) => {
    db.dlq.set(id, { status: "failed", lastError });
  },
  recordWebhookReceived: async () => ({}),
}));

vi.mock("next/headers", () => ({
  headers: async () => ({
    get: (name: string) => (name === "stripe-signature" ? "t=1,v1=x" : null),
  }),
}));

vi.mock("@/lib/stripe", () => ({
  stripe: {
    webhooks: { constructEvent: () => currentEvent },
    subscriptions: {
      retrieve: async (id: string) => {
        const live = liveStripe.get(id);
        if (!live) throw new Error(`No such subscription: ${id}`);
        return live;
      },
    },
  },
  getPlanByPriceId: (priceId: string) =>
    priceId.startsWith("price_basic")
      ? "basic"
      : priceId.startsWith("price_premium")
        ? "premium"
        : null,
  PLANS: {
    free: { name: "Free", price: 0 },
    basic: { name: "Basic", price: 9.99, yearlyPrice: 95.9 },
    premium: { name: "Premium", price: 19.99, yearlyPrice: 191.9 },
  },
}));

vi.mock("@/lib/email", () => ({
  sendSubscriptionConfirmation: async () => {
    emails.confirmation++;
    return { success: true };
  },
  sendSubscriptionCancelled: async () => {
    emails.cancelled++;
    return { success: true };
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

// ---------------------------------------------------------------------------
// Generators
// ---------------------------------------------------------------------------

const STRIPE_STATUSES = [
  "active",
  "canceled",
  "incomplete",
  "incomplete_expired",
  "past_due",
  "paused",
  "trialing",
  "unpaid",
] as const;
const OUR_STATUSES = [
  "active",
  "trialing",
  "cancelled",
  "suspended",
  "expired",
];
const OUR_PLANS = ["free", "basic", "premium"];

// Each user owns one Stripe subscription, as checkout creates them.
const USERS = ["user_1", "user_2"] as const;
const SUB_FOR: Record<(typeof USERS)[number], string> = {
  user_1: "sub_1",
  user_2: "sub_2",
};

const unix = fc.integer({ min: 1_600_000_000, max: 2_000_000_000 });

const stripeSubscription = (user: (typeof USERS)[number]) =>
  fc
    .record({
      status: fc.constantFrom(...STRIPE_STATUSES),
      priceId: fc.constantFrom(
        "price_basic_monthly",
        "price_basic_yearly",
        "price_premium_monthly",
        "price_premium_yearly",
        "price_from_elsewhere",
      ),
      interval: fc.constantFrom("month", "year"),
      periodStart: unix,
      periodLength: fc.integer({ min: 1, max: 400 * 86_400 }),
      cancelAtPeriodEnd: fc.boolean(),
      cancelAt: fc.option(unix, { nil: null }),
      canceledAt: fc.option(unix, { nil: null }),
      trialStart: fc.option(unix, { nil: null }),
      trialEnd: fc.option(unix, { nil: null }),
    })
    .map(
      (s): StripeSub => ({
        id: SUB_FOR[user],
        object: "subscription",
        customer: `cus_${user}`,
        status: s.status,
        metadata: { userId: user },
        start_date: s.periodStart,
        trial_start: s.trialStart,
        trial_end: s.trialEnd,
        cancel_at_period_end: s.cancelAtPeriodEnd,
        cancel_at: s.cancelAt,
        canceled_at: s.canceledAt,
        // API 2025-03-31 onward: the billing period lives on the item.
        items: {
          data: [
            {
              price: { id: s.priceId, recurring: { interval: s.interval } },
              current_period_start: s.periodStart,
              current_period_end: s.periodStart + s.periodLength,
            },
          ],
        },
      }),
    );

type GeneratedEvent = {
  id: string;
  type: string;
  data: { object: unknown };
  /** Stripe's state at the time of the event, installed before delivery. */
  live?: StripeSub;
};

let eventCounter = 0;
const nextEventId = () => `evt_${eventCounter++}`;

const anEvent: fc.Arbitrary<GeneratedEvent> = fc
  .constantFrom(...USERS)
  .chain((user) =>
    fc.oneof(
      stripeSubscription(user).map((live) => ({
        id: "",
        type: "checkout.session.completed",
        data: {
          object: {
            id: `cs_${user}`,
            object: "checkout.session",
            customer: `cus_${user}`,
            subscription: SUB_FOR[user],
            metadata: { userId: user },
          },
        },
        live,
      })),
      fc
        .tuple(
          fc.constantFrom(
            "customer.subscription.created",
            "customer.subscription.updated",
          ),
          stripeSubscription(user),
        )
        .map(([type, live]) => ({
          id: "",
          type,
          data: { object: live },
          live,
        })),
      stripeSubscription(user).map((s) => {
        const live = { ...s, status: "canceled" };
        return {
          id: "",
          type: "customer.subscription.deleted",
          data: { object: live },
          live,
        };
      }),
      fc
        .constantFrom("invoice.payment_succeeded", "invoice.payment_failed")
        .map((type) => ({
          id: "",
          type,
          data: {
            object: {
              id: `in_${user}`,
              object: "invoice",
              parent: { subscription_details: { subscription: SUB_FOR[user] } },
            },
          },
        })),
    ),
  )
  // Ids are assigned at generation so a replayed event keeps its own.
  .map((e) => ({ ...e, id: nextEventId() }));

async function deliver(event: GeneratedEvent) {
  if (event.live) liveStripe.set(event.live.id, event.live);
  currentEvent = { id: event.id, type: event.type, data: event.data };
  const { POST } = await import("@/app/api/webhooks/stripe/route");
  return POST(
    new NextRequest("http://localhost:3000/api/webhooks/stripe", {
      method: "POST",
      body: "{}",
    }),
  );
}

function expectRowsWellFormed() {
  for (const row of db.subscriptions.values()) {
    expect(OUR_STATUSES).toContain(row.status);
    expect(OUR_PLANS).toContain(row.plan);
  }
}

beforeEach(() => {
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test_secret");
  resetModel();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

// ---------------------------------------------------------------------------
// Properties
// ---------------------------------------------------------------------------

describe("POST /api/webhooks/stripe (property)", () => {
  it("a second delivery of any event changes nothing and sends no email", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(anEvent, { maxLength: 8 }),
        anEvent,
        async (history, event) => {
          resetModel();
          for (const e of history) await deliver(e);

          await deliver(event);
          const afterFirst = snapshot();
          const emailsAfterFirst = { ...emails };

          const response = await deliver(event);

          expect(response.status).toBe(200);
          expect(snapshot()).toBe(afterFirst);
          expect(emails).toEqual(emailsAfterFirst);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("a redelivered checkout does not undo what happened since", async () => {
    // Stripe can redeliver an event long after the first delivery, by which
    // time the customer may have scheduled a cancellation in the portal.
    //
    // Deletion is left out of what happens in between: it unlinks the row, so
    // a checkout redelivered after it is processed again. It re-links the row
    // with Stripe's live status, which is then "canceled" and grants nothing,
    // but it does send a second confirmation email.
    await fc.assert(
      fc.asyncProperty(
        anEvent.filter((e) => e.type === "checkout.session.completed"),
        fc.array(
          anEvent.filter((e) => e.type !== "customer.subscription.deleted"),
          { maxLength: 6 },
        ),
        async (checkout, later) => {
          resetModel();
          await deliver(checkout);
          for (const e of later) await deliver(e);
          const before = snapshot();
          const confirmations = emails.confirmation;

          await deliver(checkout);

          expect(snapshot()).toBe(before);
          expect(emails.confirmation).toBe(confirmations);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("only ever stores a known status and plan, and never hands a used trial back", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(anEvent, { maxLength: 15 }), async (events) => {
        resetModel();
        const trialUsed = new Set<string>();

        for (const event of events) {
          const response = await deliver(event);
          expect(response.status).toBe(200);
          expectRowsWellFormed();

          for (const [userId, user] of db.users) {
            if (trialUsed.has(userId)) expect(user.hasUsedTrial).toBe(true);
            if (user.hasUsedTrial) trialUsed.add(userId);
          }
        }
      }),
      { numRuns: 100 },
    );
  });

  it("a checkout for a trialing subscription burns the user's one trial", async () => {
    await fc.assert(
      fc.asyncProperty(
        anEvent.filter(
          (e) =>
            e.type === "checkout.session.completed" &&
            e.live?.status === "trialing",
        ),
        async (checkout) => {
          resetModel();
          await deliver(checkout);
          const userId = (checkout.live!.metadata as { userId: string }).userId;
          expect(db.users.get(userId)?.hasUsedTrial).toBe(true);
        },
      ),
      { numRuns: 50 },
    );
  });

  it("a subscription event entitles exactly when Stripe says active or trialing", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(anEvent, { maxLength: 6 }),
        anEvent.filter(
          (e) =>
            e.type === "customer.subscription.updated" ||
            e.type === "customer.subscription.created",
        ),
        async (history, update) => {
          resetModel();
          for (const e of history) await deliver(e);
          await deliver(update);

          const live = update.live!;
          const row = [...db.subscriptions.values()].find(
            (r) => r.stripeSubscriptionId === live.id,
          );
          if (!row) return; // No checkout yet: the handler has nothing to update.

          expect(row.status).toBe(subscriptionStatusFor(live.status));
          expect(["active", "trialing"].includes(row.status)).toBe(
            live.status === "active" || live.status === "trialing",
          );
        },
      ),
      { numRuns: 100 },
    );
  });

  it("an event for one subscription never rewrites a row linked to another", async () => {
    // A late event for a subscription the customer has since replaced must
    // not land on the row of the one they pay for now.
    await fc.assert(
      fc.asyncProperty(
        anEvent.filter(
          (e) =>
            e.type === "checkout.session.completed" &&
            (e.live?.metadata as { userId: string }).userId === "user_1",
        ),
        stripeSubscription("user_1"),
        fc.constantFrom(
          "customer.subscription.created",
          "customer.subscription.updated",
          "customer.subscription.deleted",
        ),
        async (checkout, other, type) => {
          resetModel();
          await deliver(checkout);
          const before = snapshot();

          const old = { ...other, id: "sub_replaced" };
          await deliver({ id: nextEventId(), type, data: { object: old } });

          expect(snapshot()).toBe(before);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("refuses a malformed object before any write, and still answers 200", async () => {
    const schemaFor: Record<
      string,
      { safeParse: (v: unknown) => { success: boolean } }
    > = {
      "checkout.session.completed": stripeCheckoutSessionSchema,
      "customer.subscription.created": stripeSubscriptionSchema,
      "customer.subscription.updated": stripeSubscriptionSchema,
      "customer.subscription.deleted": stripeSubscriptionSchema,
    };

    await fc.assert(
      fc.asyncProperty(
        fc.array(anEvent, { maxLength: 4 }),
        fc.constantFrom(...Object.keys(schemaFor)),
        fc.oneof(
          fc.anything(),
          // Near-misses: a real-looking object with one field broken.
          stripeSubscription("user_1").chain((s) =>
            fc
              .constantFrom("id", "status", "items", "metadata", "canceled_at")
              .chain((field) =>
                fc
                  .oneof(
                    fc.constant(undefined),
                    fc.integer(),
                    fc.string(),
                    fc.object(),
                  )
                  .map((bad) => ({ ...s, [field]: bad })),
              ),
          ),
        ),
        async (history, type, object) => {
          const schema = schemaFor[type]!;
          fc.pre(!schema.safeParse(object).success);

          resetModel();
          for (const e of history) await deliver(e);
          const before = snapshot();
          const writes = db.writes;
          const sent = { ...emails };

          const id = nextEventId();
          const response = await deliver({ id, type, data: { object } });

          expect(response.status).toBe(200);
          expect(db.writes).toBe(writes);
          expect(snapshot()).toBe(before);
          expect(emails).toEqual(sent);
          expect(db.dlq.get(id)?.status).toBe("failed");
          expect(db.dlq.get(id)?.lastError).toMatch(/^Malformed /);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("answers 200 for any object under any handled type, and leaves rows well formed", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(
          "checkout.session.completed",
          "customer.subscription.created",
          "customer.subscription.updated",
          "customer.subscription.deleted",
          "invoice.payment_succeeded",
          "invoice.payment_failed",
        ),
        fc.anything(),
        async (type, object) => {
          resetModel();
          const response = await deliver({
            id: nextEventId(),
            type,
            data: { object },
          });
          expect(response.status).toBe(200);
          expectRowsWellFormed();
        },
      ),
      { numRuns: 100 },
    );
  });
});
