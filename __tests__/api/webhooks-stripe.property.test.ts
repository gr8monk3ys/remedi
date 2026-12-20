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
 * - handlers apply Stripe's live subscription, not the payload, so for any
 *   delivery order of the same events the final rows are the same, and match
 *   what Stripe says now; a dead subscription never re-links or re-grants;
 * - when Stripe cannot be read the route answers 500 with no writes, and the
 *   redelivery is handled normally;
 * - a confirmation email goes out only for a subscription that is active or
 *   trialing;
 * - whatever happens, a subscription row only ever holds a status and plan
 *   the app understands, and a used trial is never handed back;
 * - a subscription event grants entitlement exactly when Stripe says the
 *   subscription is active or trialing;
 * - a malformed object is refused before any write, lands in the DLQ as
 *   failed, and the route still answers 200 so Stripe stops retrying;
 * - a partial refund never changes access; a full refund or lost dispute of
 *   the current period's charge ends it; for any interleaving of payment,
 *   refund and dispute events, access ends up granted exactly when the
 *   current period is paid and its charge was not reversed.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import fc from "fast-check";
import { subscriptionStatusFor } from "@/lib/subscription-status";
import {
  stripeChargeSchema,
  stripeCheckoutSessionSchema,
  stripeDisputeSchema,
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
  accessRevokedForPeriodEnd: Date | null;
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
  dlq: new Map<
    string,
    { status: string; attempts: number; lastError?: string }
  >(),
};
// When true, every stripe.subscriptions.retrieve call fails.
let stripeDown = false;
// What stripe.subscriptions.retrieve answers: Stripe's own current state.
const liveStripe = new Map<string, StripeSub>();
// Stripe's charges and invoices, and which invoice each payment intent paid.
const liveCharges = new Map<string, Record<string, unknown>>();
const liveInvoices = new Map<string, Record<string, unknown>>();
const invoicePaidBy = new Map<string, string>();
let currentEvent: unknown = null;

const emails = { confirmation: 0, cancelled: 0 };
// Who each email went to, in order.
const sent: Array<{ kind: "confirmation" | "cancelled"; userId: string }> = [];

function resetModel() {
  db.subscriptions.clear();
  db.users.clear();
  db.dlq.clear();
  db.writes = 0;
  db.nextId = 0;
  liveStripe.clear();
  liveCharges.clear();
  liveInvoices.clear();
  invoicePaidBy.clear();
  stripeDown = false;
  emails.confirmation = 0;
  emails.cancelled = 0;
  sent.length = 0;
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
        cancelledAt: data.cancelledAt ?? null,
        cancelAtPeriodEnd: data.cancelAtPeriodEnd ?? false,
        accessRevokedForPeriodEnd: null,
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
      accessRevokedForPeriodEnd: null,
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
      accessRevokedForPeriodEnd: null,
    });
    return copy(row);
  },
  revokeSubscriptionAccess: async (id: string, periodEnd: Date) => {
    db.writes++;
    const row = db.subscriptions.get(id);
    if (!row) throw new Error("Record to update not found");
    Object.assign(row, {
      status: "expired",
      accessRevokedForPeriodEnd: periodEnd,
    });
    return copy(row);
  },
  getUserContactInfo: async (userId: string) => ({
    email: `${userId}@example.com`,
    name: userId,
  }),
  // Same contract as lib/db/webhook-events.ts: a first delivery, or one after
  // a failed attempt, is claimed; anything else is refused with the status.
  claimWebhookEvent: async (event: { id: string }) => {
    const prev = db.dlq.get(event.id);
    if (prev && prev.status !== "failed") {
      return { claimed: false, status: prev.status };
    }
    const attempts = (prev?.attempts ?? 0) + 1;
    db.dlq.set(event.id, { status: "pending", attempts });
    return { claimed: true, id: event.id, attempts };
  },
  markWebhookEventProcessed: async (id: string) => {
    const prev = db.dlq.get(id)!;
    db.dlq.set(id, { status: "processed", attempts: prev.attempts });
  },
  markWebhookEventFailed: async (id: string, lastError: string) => {
    const prev = db.dlq.get(id)!;
    db.dlq.set(id, { status: "failed", attempts: prev.attempts, lastError });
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
        if (stripeDown) throw new Error("Stripe API unavailable");
        const live = liveStripe.get(id);
        if (!live) throw new Error(`No such subscription: ${id}`);
        return live;
      },
    },
    charges: {
      retrieve: async (id: string) => {
        if (stripeDown) throw new Error("Stripe API unavailable");
        const charge = liveCharges.get(id);
        if (!charge) throw new Error(`No such charge: ${id}`);
        return charge;
      },
    },
    invoicePayments: {
      list: async (params: { payment: { payment_intent: string } }) => {
        if (stripeDown) throw new Error("Stripe API unavailable");
        const invoice = invoicePaidBy.get(params.payment.payment_intent);
        return { data: invoice ? [{ invoice }] : [] };
      },
    },
    invoices: {
      retrieve: async (id: string) => {
        if (stripeDown) throw new Error("Stripe API unavailable");
        const invoice = liveInvoices.get(id);
        if (!invoice) throw new Error(`No such invoice: ${id}`);
        return invoice;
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
  sendSubscriptionConfirmation: async (
    _to: string,
    _data: unknown,
    userId: string,
  ) => {
    emails.confirmation++;
    sent.push({ kind: "confirmation", userId });
    return { success: true };
  },
  sendSubscriptionCancelled: async (
    _to: string,
    _data: unknown,
    userId: string,
  ) => {
    emails.cancelled++;
    sent.push({ kind: "cancelled", userId });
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

type User = (typeof USERS)[number];

type GeneratedEvent = {
  id: string;
  type: string;
  /** Whose subscription the event is about (not part of what is delivered). */
  user?: User;
  data: { object: unknown };
  /** Stripe's state at the time of the event, installed before delivery. */
  live?: StripeSub;
};

let eventCounter = 0;
const nextEventId = () => `evt_${eventCounter++}`;

const eventFor = (user: User): fc.Arbitrary<GeneratedEvent> =>
  fc
    .oneof(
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
    )
    // Ids are assigned at generation so a replayed event keeps its own.
    .map((e) => ({ ...e, user, id: nextEventId() }));

const anEvent: fc.Arbitrary<GeneratedEvent> = fc
  .constantFrom(...USERS)
  .chain(eventFor);

/**
 * Deliver an event. By default Stripe's state becomes the state the event was
 * generated with (events arriving in the order they happened); with
 * `{ late: true }` Stripe's state is left as it is, so the payload can be
 * older than what Stripe says now.
 */
async function deliver(event: GeneratedEvent, { late = false } = {}) {
  if (event.live && !late) liveStripe.set(event.live.id, event.live);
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

const ENTITLING = ["active", "trialing"];
const hasEnded = (status: string) =>
  status === "canceled" || status === "incomplete_expired";
const planFor = (priceId: string) =>
  priceId.startsWith("price_basic")
    ? "basic"
    : priceId.startsWith("price_premium")
      ? "premium"
      : null;

type LiveItem = {
  price: { id: string; recurring: { interval: string } };
  current_period_start: number;
  current_period_end: number;
};
const itemOf = (live: StripeSub) =>
  (live.items as { data: LiveItem[] }).data[0]!;

const rowOf = (user: User) =>
  [...db.subscriptions.values()].find((r) => r.userId === user) ?? null;

const sentTo = (user: User, kind: "confirmation" | "cancelled") =>
  sent.filter((e) => e.userId === user && e.kind === kind).length;

/** The row says what Stripe's live subscription says. */
function expectRowMatchesLive(
  row: SubscriptionRow | null,
  live: StripeSub,
  planIfUnknownPrice: string,
) {
  const item = itemOf(live);
  expect(row).not.toBeNull();
  expect(row!.stripeSubscriptionId).toBe(live.id);
  expect(row!.status).toBe(subscriptionStatusFor(live.status));
  expect(row!.plan).toBe(planFor(item.price.id) ?? planIfUnknownPrice);
  expect(row!.priceId).toBe(item.price.id);
  expect(row!.currentPeriodEnd?.getTime()).toBe(item.current_period_end * 1000);
  expect(row!.cancelAtPeriodEnd).toBe(
    Boolean(live.cancel_at_period_end || live.cancel_at),
  );
}

/**
 * Each user's row (without the generated row id, which depends on creation
 * order), trial and emails. A downgrade stamps expiresAt and cancelledAt with
 * the clock, so those are left out of an unlinked row.
 */
function stateByUser() {
  return JSON.stringify(
    USERS.map((user) => {
      const row = rowOf(user);
      const fields = row
        ? Object.fromEntries(
            Object.entries(row).filter(
              ([key]) =>
                key !== "id" &&
                !(
                  row.stripeSubscriptionId === null &&
                  (key === "expiresAt" || key === "cancelledAt")
                ),
            ),
          )
        : null;
      return {
        row: fields,
        trial: db.users.get(user),
        sent: sent.filter((e) => e.userId === user).map((e) => e.kind),
      };
    }),
  );
}

const permutationOf = <T>(items: T[]) =>
  fc.shuffledSubarray(items, {
    minLength: items.length,
    maxLength: items.length,
  });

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
    // time the customer may have scheduled a cancellation in the portal, or
    // the subscription may have been deleted. The event id is already in the
    // ledger as processed, so nothing runs: no re-link, no second email.
    await fc.assert(
      fc.asyncProperty(
        anEvent.filter((e) => e.type === "checkout.session.completed"),
        fc.array(anEvent, { maxLength: 6 }),
        async (checkout, later) => {
          resetModel();
          await deliver(checkout);
          for (const e of later) await deliver(e);
          const before = snapshot();
          const confirmations = emails.confirmation;

          await deliver(checkout, { late: true });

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
      "charge.refunded": stripeChargeSchema,
      "charge.dispute.closed": stripeDisputeSchema,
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
          "charge.refunded",
          "charge.dispute.closed",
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
  it("for any delivery order, the final rows match Stripe's live subscriptions", async () => {
    // Every handler reads Stripe at handling time, so stale payloads (each
    // event below carries its own, older snapshot) cannot decide the result.
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          user_1: stripeSubscription("user_1"),
          user_2: stripeSubscription("user_2"),
        }),
        fc
          .array(anEvent, { maxLength: 10 })
          .chain((events) =>
            fc.tuple(fc.constant(events), permutationOf(events)),
          ),
        async (live, [events, reordered]) => {
          const run = async (order: GeneratedEvent[]) => {
            resetModel();
            for (const user of USERS) liveStripe.set(SUB_FOR[user], live[user]);
            for (const e of order) {
              const response = await deliver(e, { late: true });
              expect(response.status).toBe(200);
            }
            return stateByUser();
          };

          const first = await run(events);

          for (const user of USERS) {
            const now = live[user];
            const checkedOut = events.some(
              (e) => e.type === "checkout.session.completed" && e.user === user,
            );
            if (checkedOut && !hasEnded(now.status)) {
              expectRowMatchesLive(rowOf(user), now, "basic");
            } else {
              // Nothing links a row to a subscription that has ended.
              expect(rowOf(user)).toBeNull();
            }
            const entitled = ENTITLING.includes(
              subscriptionStatusFor(now.status),
            );
            expect(sentTo(user, "confirmation")).toBe(
              checkedOut && entitled ? 1 : 0,
            );
            expect(sentTo(user, "cancelled")).toBe(0);
          }

          expect(await run(reordered)).toBe(first);
        },
      ),
      { numRuns: 150 },
    );
  });

  it("late events after a subscription changed leave its row matching Stripe, in any order", async () => {
    // The customer checked out under `before`; Stripe now says `now`. Events
    // from any point in between (or before) arrive late, in any order.
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...USERS).chain((user) =>
          fc.tuple(
            fc.constant(user),
            stripeSubscription(user),
            stripeSubscription(user),
            fc
              .array(eventFor(user), { maxLength: 8 })
              .chain((events) =>
                fc.tuple(fc.constant(events), permutationOf(events)),
              ),
          ),
        ),
        async ([user, before, changed, [events, reordered]]) => {
          fc.pre(!hasEnded(before.status));
          // A subscription's trial dates never change once it exists.
          const now = {
            ...changed,
            trial_start: before.trial_start,
            trial_end: before.trial_end,
          };

          const run = async (order: GeneratedEvent[]) => {
            resetModel();
            await deliver({
              id: nextEventId(),
              type: "checkout.session.completed",
              user,
              data: {
                object: {
                  id: `cs_${user}`,
                  customer: `cus_${user}`,
                  subscription: SUB_FOR[user],
                  metadata: { userId: user },
                },
              },
              live: before,
            });
            liveStripe.set(SUB_FOR[user], now);
            for (const e of order) {
              const response = await deliver(e, { late: true });
              expect(response.status).toBe(200);
            }
            return stateByUser();
          };

          const first = await run(events);
          const row = rowOf(user);
          const touched = events.some(
            (e) => e.type !== "checkout.session.completed",
          );

          if (!touched) {
            // Only replayed checkouts: the linked row is left as it was.
            expect(row?.stripeSubscriptionId).toBe(SUB_FOR[user]);
            expect(row?.status).toBe(subscriptionStatusFor(before.status));
          } else if (hasEnded(now.status)) {
            // Downgraded once, never re-linked or re-granted.
            expect(row?.stripeSubscriptionId).toBeNull();
            expect(row?.plan).toBe("free");
            expect(ENTITLING).not.toContain(row?.status);
            expect(sentTo(user, "cancelled")).toBe(1);
          } else {
            expectRowMatchesLive(
              row,
              now,
              planFor(itemOf(before).price.id) ?? "basic",
            );
            expect(sentTo(user, "cancelled")).toBe(0);
          }
          // Only the original checkout can confirm, and only a paid one.
          expect(sentTo(user, "confirmation")).toBe(
            ENTITLING.includes(subscriptionStatusFor(before.status)) ? 1 : 0,
          );

          expect(await run(reordered)).toBe(first);
        },
      ),
      { numRuns: 150 },
    );
  });

  it("when Stripe cannot be read: 500, no writes, and the redelivery is handled", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(anEvent, { maxLength: 6 }),
        anEvent,
        async (history, event) => {
          resetModel();
          for (const e of history) await deliver(e);

          const sub = SUB_FOR[event.user!];
          const rows = [...db.subscriptions.values()];
          const linked = rows.some((r) => r.stripeSubscriptionId === sub);
          const unlinkedUserRow = rows.some(
            (r) => r.userId === event.user && !r.stripeSubscriptionId,
          );
          const needsStripe = event.type.startsWith("customer.subscription.")
            ? linked || unlinkedUserRow
            : event.type === "checkout.session.completed"
              ? !linked
              : linked;

          const before = snapshot();
          const writes = db.writes;
          const emailsSent = sent.length;

          stripeDown = true;
          const response = await deliver(event);

          if (!needsStripe) {
            expect(response.status).toBe(200);
            return;
          }
          expect(response.status).toBe(500);
          expect(db.writes).toBe(writes);
          expect(snapshot()).toBe(before);
          expect(sent.length).toBe(emailsSent);
          expect(db.dlq.get(event.id)?.status).toBe("failed");

          stripeDown = false;
          const retry = await deliver(event);
          expect(retry.status).toBe(200);
          expect(db.dlq.get(event.id)?.status).toBe("processed");
          expect(db.dlq.get(event.id)?.attempts).toBe(2);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("sends a confirmation only for a checkout whose subscription is active or trialing", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(anEvent, { maxLength: 15 }), async (events) => {
        resetModel();
        for (const event of events) {
          const confirmations = emails.confirmation;
          await deliver(event);
          if (emails.confirmation > confirmations) {
            expect(event.type).toBe("checkout.session.completed");
            expect(ENTITLING).toContain(event.live!.status);
          }
        }
      }),
      { numRuns: 100 },
    );
  });
});

// ---------------------------------------------------------------------------
// Refunds and disputes
// ---------------------------------------------------------------------------

const DAY = 86_400;
const AMOUNT = 999;

/** What happened to the charge that paid for one billing period. */
type Reversal = "none" | "partial" | "full" | "won" | "lost";
const REVERSALS: Reversal[] = ["none", "partial", "full", "won", "lost"];
const ends = (r: Reversal) => r === "full" || r === "lost";

/**
 * user_1's billing history in Stripe: one paid invoice per period, the last
 * period being the current one, and what became of each period's charge.
 */
const billingHistory = fc.record({
  start: fc.integer({ min: 1_600_000_000, max: 1_900_000_000 }),
  reversals: fc.array(fc.constantFrom(...REVERSALS), {
    minLength: 1,
    maxLength: 4,
  }),
  status: fc.constantFrom("active", "active", "past_due", "unpaid", "canceled"),
  priceId: fc.constantFrom("price_basic_monthly", "price_premium_monthly"),
  partialRefund: fc.integer({ min: 1, max: AMOUNT - 1 }),
});
type BillingHistory = {
  start: number;
  reversals: Reversal[];
  status: string;
  priceId: string;
  partialRefund: number;
};

const periodEnd = (h: { start: number }, i: number) =>
  h.start + (i + 1) * 30 * DAY;

function liveSubscriptionFor(h: BillingHistory, period: number): StripeSub {
  return {
    id: "sub_1",
    object: "subscription",
    customer: "cus_user_1",
    status: h.status,
    metadata: { userId: "user_1" },
    start_date: h.start,
    trial_start: null,
    trial_end: null,
    cancel_at_period_end: false,
    cancel_at: null,
    canceled_at: null,
    items: {
      data: [
        {
          price: { id: h.priceId, recurring: { interval: "month" } },
          current_period_start: periodEnd(h, period) - 30 * DAY,
          current_period_end: periodEnd(h, period),
        },
      ],
    },
  };
}

/** Period `i`'s charge, after what happened to it. */
function chargeObject(i: number, reversal: Reversal, partialRefund: number) {
  const refunded =
    reversal === "full" ? AMOUNT : reversal === "partial" ? partialRefund : 0;
  return {
    id: `ch_${i}`,
    object: "charge",
    amount: AMOUNT,
    amount_refunded: refunded,
    refunded: refunded === AMOUNT,
    disputed: reversal === "won" || reversal === "lost",
    payment_intent: `pi_${i}`,
  };
}

/** Stripe's record of period `i`: its invoice, and the charge that paid it. */
function installPeriod(
  i: number,
  h: { start: number },
  reversal: Reversal,
  partialRefund = 1,
) {
  liveInvoices.set(`in_${i}`, {
    id: `in_${i}`,
    object: "invoice",
    parent: { subscription_details: { subscription: "sub_1" } },
    lines: {
      data: [
        {
          period: { start: periodEnd(h, i) - 30 * DAY, end: periodEnd(h, i) },
        },
      ],
    },
  });
  invoicePaidBy.set(`pi_${i}`, `in_${i}`);
  liveCharges.set(`ch_${i}`, chargeObject(i, reversal, partialRefund));
}

const checkoutEvent = (): GeneratedEvent => ({
  id: nextEventId(),
  type: "checkout.session.completed",
  user: "user_1",
  data: {
    object: {
      id: "cs_user_1",
      customer: "cus_user_1",
      subscription: "sub_1",
      metadata: { userId: "user_1" },
    },
  },
});

const paymentEvent = (i: number): GeneratedEvent => ({
  id: nextEventId(),
  type: "invoice.payment_succeeded",
  data: {
    object: {
      id: `in_${i}`,
      object: "invoice",
      parent: { subscription_details: { subscription: "sub_1" } },
    },
  },
});

/** The event Stripe sends for what happened to period `i`'s charge. */
function reversalEvent(
  i: number,
  reversal: Reversal,
  partialRefund = 1,
): GeneratedEvent | null {
  if (reversal === "partial" || reversal === "full") {
    return {
      id: nextEventId(),
      type: "charge.refunded",
      data: { object: chargeObject(i, reversal, partialRefund) },
    };
  }
  if (reversal === "won" || reversal === "lost") {
    return {
      id: nextEventId(),
      type: "charge.dispute.closed",
      data: {
        object: {
          id: `dp_${i}`,
          object: "dispute",
          charge: `ch_${i}`,
          status: reversal,
        },
      },
    };
  }
  return null;
}

/** Install the history as Stripe's current state. */
function installBilling(h: BillingHistory) {
  h.reversals.forEach((reversal, i) =>
    installPeriod(i, h, reversal, h.partialRefund),
  );
  liveStripe.set("sub_1", liveSubscriptionFor(h, h.reversals.length - 1));
}

/** The events the history produced, each once. */
function eventsOf(h: BillingHistory): GeneratedEvent[] {
  const current = h.reversals.length - 1;
  return [
    ...h.reversals.map((_, i) => paymentEvent(i)),
    ...h.reversals.flatMap(
      (reversal, i) => reversalEvent(i, reversal, h.partialRefund) ?? [],
    ),
    {
      id: nextEventId(),
      type: "customer.subscription.updated",
      data: { object: liveSubscriptionFor(h, current) },
    },
  ];
}

const entitled = (row: SubscriptionRow | null) =>
  row !== null && ENTITLING.includes(row.status);

describe("POST /api/webhooks/stripe refunds and disputes (property)", () => {
  it("a partial refund never changes access", async () => {
    await fc.assert(
      fc.asyncProperty(
        billingHistory,
        fc.nat(),
        fc.integer({ min: 1, max: AMOUNT - 1 }),
        async (h, pick, refund) => {
          const i = pick % h.reversals.length;
          fc.pre(h.reversals[i] === "none" || h.reversals[i] === "partial");
          resetModel();
          installBilling(h);
          const events = eventsOf(h);
          await deliver(checkoutEvent(), { late: true });
          for (const e of events) await deliver(e, { late: true });
          const before = snapshot();
          const writes = db.writes;

          liveCharges.set(`ch_${i}`, chargeObject(i, "partial", refund));
          const response = await deliver(reversalEvent(i, "partial", refund)!, {
            late: true,
          });

          expect(response.status).toBe(200);
          expect(snapshot()).toBe(before);
          expect(db.writes).toBe(writes);
        },
      ),
      { numRuns: 150 },
    );
  });

  it("a full refund or lost dispute of the current period's charge ends access until a later period is paid", async () => {
    await fc.assert(
      fc.asyncProperty(
        billingHistory,
        fc.constantFrom<Reversal>("full", "lost"),
        async (history, reversal) => {
          const h = {
            ...history,
            status: "active",
            reversals: history.reversals.map(() => "none" as Reversal),
          };
          const current = h.reversals.length - 1;
          resetModel();
          installBilling(h);
          const events = eventsOf(h);
          await deliver(checkoutEvent(), { late: true });
          for (const e of events) await deliver(e, { late: true });
          expect(entitled(rowOf("user_1"))).toBe(true);

          liveCharges.set(`ch_${current}`, chargeObject(current, reversal, 1));
          const reversed = reversalEvent(current, reversal)!;
          expect((await deliver(reversed, { late: true })).status).toBe(200);

          const row = rowOf("user_1");
          expect(entitled(row)).toBe(false);
          expect(row?.stripeSubscriptionId).toBe("sub_1");
          expect(row?.accessRevokedForPeriodEnd?.getTime()).toBe(
            periodEnd(h, current) * 1000,
          );

          // Redelivery changes nothing further.
          const after = snapshot();
          const writes = db.writes;
          await deliver(reversed, { late: true });
          expect(snapshot()).toBe(after);
          expect(db.writes).toBe(writes);

          // Nor does Stripe saying the same period is still active.
          await deliver(
            {
              id: nextEventId(),
              type: "customer.subscription.updated",
              data: { object: liveSubscriptionFor(h, current) },
            },
            { late: true },
          );
          await deliver(paymentEvent(current), { late: true });
          expect(entitled(rowOf("user_1"))).toBe(false);

          // A later paid period restores access.
          const next = current + 1;
          installPeriod(next, h, "none");
          liveStripe.set("sub_1", liveSubscriptionFor(h, next));
          await deliver(paymentEvent(next), { late: true });
          expect(entitled(rowOf("user_1"))).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("any interleaving of payment, refund and dispute events grants access exactly when the current period is paid and not reversed", async () => {
    await fc.assert(
      fc.asyncProperty(
        billingHistory.chain((h) => {
          const events = eventsOf(h);
          return fc.tuple(
            fc.constant(h),
            // Every event at least once, some twice, in any order.
            fc
              .subarray(events)
              .chain((again) => permutationOf([...events, ...again])),
          );
        }),
        async ([h, order]) => {
          resetModel();
          installBilling(h);
          await deliver(checkoutEvent(), { late: true });
          for (const e of order) {
            const response = await deliver(e, { late: true });
            expect(response.status).toBe(200);
          }

          const row = rowOf("user_1");
          if (hasEnded(h.status)) {
            expect(row).toBeNull();
            return;
          }
          const paid = ENTITLING.includes(subscriptionStatusFor(h.status));
          const reversed = ends(h.reversals[h.reversals.length - 1]!);
          expect(row?.stripeSubscriptionId).toBe("sub_1");
          expect(entitled(row)).toBe(paid && !reversed);
          expectRowsWellFormed();
        },
      ),
      { numRuns: 200 },
    );
  });
});
