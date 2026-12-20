/**
 * Stripe Webhook Handler
 *
 * Processes Stripe webhook events for subscription management.
 * Handles subscription creation, updates, cancellation, payment events, and
 * refunds and lost disputes of the charges that paid for a period.
 *
 * Each event id is handled once (the WebhookEvent ledger), and every handler
 * applies Stripe's live subscription rather than the event payload, so late
 * or reordered deliveries cannot move a row backwards.
 *
 * POST /api/webhooks/stripe
 */

import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import Stripe from "stripe";
import type { z } from "zod";
import { stripe, getPlanByPriceId, PLANS } from "@/lib/stripe";
import {
  findSubscriptionByStripeId,
  findSubscriptionByUserId,
  upsertSubscriptionForCheckout,
  markUserTrialUsed,
  updateSubscriptionFromStripe,
  downgradeSubscriptionToFree,
  revokeSubscriptionAccess,
  getUserContactInfo,
  claimWebhookEvent,
  markWebhookEventProcessed,
  markWebhookEventFailed,
  recordWebhookReceived,
} from "@/lib/db";
import {
  subscriptionStatusFor,
  statusAfterRevocation,
  ENTITLING_STATUSES,
} from "@/lib/subscription-status";
import {
  stripeChargeSchema,
  stripeCheckoutSessionSchema,
  stripeDisputeSchema,
  stripeInvoiceSchema,
  stripeSubscriptionSchema,
} from "@/lib/validations/stripe-webhook";
import { createLogger } from "@/lib/logger";
import { postCustomerRow } from "@/lib/customers-sheet";
import {
  sendSubscriptionConfirmation,
  sendSubscriptionCancelled,
} from "@/lib/email";

const log = createLogger("stripe-webhook");

// Disable body parsing for webhook signature verification
export const runtime = "nodejs";

/**
 * Verify Stripe webhook signature
 */
async function verifyWebhookSignature(
  body: string,
  signature: string,
): Promise<Stripe.Event> {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    throw new Error("STRIPE_WEBHOOK_SECRET is not configured");
  }

  return stripe.webhooks.constructEvent(body, signature, webhookSecret);
}

/**
 * Refuse an event object that lacks the fields its handler reads.
 *
 * Throwing here lands the event in the DLQ as "failed" with the reason, and
 * no handler write has happened yet. Without it a malformed object failed
 * wherever it first touched a missing field, which could be after a write.
 */
function assertShape<T>(schema: z.ZodType, object: unknown, kind: string): T {
  const result = schema.safeParse(object);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new Error(
      `Malformed ${kind} payload: ${issue?.path.map(String).join(".") || "(root)"} ${issue?.message ?? ""}`.trim(),
    );
  }
  return object as T;
}

/**
 * A failure Stripe should retry: the route answers 5xx and has made no
 * subscription writes. Everything else is stored in the DLQ and answered 200.
 */
class RetryableWebhookError extends Error {}

/**
 * Read from Stripe. A failure is retryable: nothing has been written yet, so
 * the route answers 500 and Stripe redelivers the event.
 */
async function readStripe<T>(what: string, read: () => Promise<T>) {
  try {
    return await read();
  } catch (err) {
    throw new RetryableWebhookError(
      `Could not read ${what} from Stripe: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

/**
 * Stripe's current state of a subscription.
 *
 * Handlers apply this rather than the event payload. Stripe delivers events
 * at least once and in no particular order, so a payload can be older than
 * what we already stored: an `updated` event from before a cancellation,
 * delivered after it, would put the customer back on a paid plan.
 */
async function retrieveLiveSubscription(
  subscriptionId: string,
): Promise<Stripe.Subscription> {
  const live = await readStripe(`subscription ${subscriptionId}`, () =>
    stripe.subscriptions.retrieve(subscriptionId),
  );
  return assertShape<Stripe.Subscription>(
    stripeSubscriptionSchema,
    live,
    "live subscription",
  );
}

/** Stripe statuses a subscription never leaves. */
function hasEnded(stripeStatus: string): boolean {
  return stripeStatus === "canceled" || stripeStatus === "incomplete_expired";
}

function entitles(status: string): boolean {
  return (ENTITLING_STATUSES as readonly string[]).includes(status);
}

/**
 * The subscription's billing period. Since API version 2025-03-31 it lives on
 * the subscription item; older payloads and fixtures carry it on the
 * subscription itself. Both are read.
 */
function billingPeriodOf(subscription: Stripe.Subscription): {
  start: Date | null;
  end: Date | null;
} {
  const item = subscription.items.data[0];
  const subscriptionLevel = subscription as unknown as {
    current_period_start?: number | null;
    current_period_end?: number | null;
  };
  const start =
    subscriptionLevel.current_period_start ?? item?.current_period_start;
  const end = subscriptionLevel.current_period_end ?? item?.current_period_end;
  return {
    start: start ? new Date(start * 1000) : null,
    end: end ? new Date(end * 1000) : null,
  };
}

/** The cancellation fields, as Stripe currently has them. */
function cancellationOf(subscription: Stripe.Subscription) {
  return {
    // The billing portal schedules a period-end cancel via `cancel_at` and
    // leaves `cancel_at_period_end` false.
    cancelAtPeriodEnd:
      subscription.cancel_at_period_end || Boolean(subscription.cancel_at),
    cancelledAt: subscription.canceled_at
      ? new Date(subscription.canceled_at * 1000)
      : null,
  };
}

/**
 * Handle checkout.session.completed event
 * Idempotent: checks if subscription already exists before creating
 */
/**
 * True when nothing on the user's existing row shows a paid subscription:
 * checkout itself leaves a free row holding only the Stripe customer ID.
 */
function hasNeverPaid(
  previous: Awaited<ReturnType<typeof findSubscriptionByUserId>>,
): boolean {
  return (
    !previous ||
    (previous.plan === "free" &&
      !previous.stripeSubscriptionId &&
      !previous.cancelledAt)
  );
}

/**
 * `isReplay` comes from the WebhookEvent log: a second delivery of the same
 * Stripe event must not repeat the first-customer side effects.
 */
async function handleCheckoutSessionCompleted(
  session: Stripe.Checkout.Session,
  isReplay: boolean,
) {
  const userId = session.metadata?.userId;
  const subscriptionId = session.subscription as string;
  const customerId = session.customer as string;

  if (!userId || !subscriptionId) {
    log.error("Missing userId or subscriptionId in session", null, {
      sessionId: session.id,
    });
    return;
  }

  // Idempotency check: skip if already processed. Only this handler sets
  // stripeSubscriptionId, so a row carrying it means this checkout has been
  // handled, whatever its status now. Checking for "active" alone let a
  // redelivered event for a trialing or incomplete subscription run again:
  // a second confirmation email, and a cancellation the customer had since
  // scheduled (cancelAtPeriodEnd) wiped by the upsert.
  const existing = await findSubscriptionByStripeId(subscriptionId);
  if (existing) {
    log.info("Subscription already processed, skipping", { subscriptionId });
    return;
  }

  const stripeSubscription = await retrieveLiveSubscription(subscriptionId);

  // A Stripe-native trial is a real trial and has to burn the one free trial
  // this account gets. The checkout path granted `trial_period_days` while
  // leaving `hasUsedTrial` false, which meant the trial could be taken again
  // and again by cancelling and re-subscribing. `trial_start` stays set after
  // the trial ends, so a checkout handled late still burns it.
  //
  // getTrialStatus() requires BOTH status "trialing" and trialEndDate to treat
  // a trial as active, so the dates are written here too — without them a
  // legitimate Stripe trial would be entitled to nothing.
  if (
    stripeSubscription.status === "trialing" ||
    stripeSubscription.trial_start
  ) {
    const trialStart = stripeSubscription.trial_start;
    const trialEnd = stripeSubscription.trial_end;
    await markUserTrialUsed(userId, {
      trialStartDate: trialStart ? new Date(trialStart * 1000) : undefined,
      trialEndDate: trialEnd ? new Date(trialEnd * 1000) : undefined,
    });
  }

  // A checkout handled after its subscription ended (a delayed or replayed
  // delivery) links nothing: linking would hand the row back to a dead
  // subscription, and the customer has nothing to be confirmed.
  if (hasEnded(stripeSubscription.status)) {
    log.info("Checkout for an ended subscription, nothing to link", {
      subscriptionId,
      status: stripeSubscription.status,
    });
    return;
  }

  const subscriptionItem = stripeSubscription.items.data[0];
  const priceId = subscriptionItem?.price.id;
  const plan = (priceId ? getPlanByPriceId(priceId) : null) || "basic";
  const interval = subscriptionItem?.price.recurring?.interval || "month";
  const period = billingPeriodOf(stripeSubscription);
  const currentPeriodStart = period.start ?? new Date();
  const currentPeriodEnd = period.end ?? new Date();

  // Reflect what Stripe actually says, rather than assuming "active".
  //
  // This used to hardcode `status: "active"` without consulting
  // `stripeSubscription.status` or `session.payment_status`. Every entitlement
  // check keys off exactly that field, so a subscription that had never
  // produced a paid invoice — a trial, or one left `incomplete` because SCA
  // was never completed — granted full paid limits indefinitely.
  const status = subscriptionStatusFor(stripeSubscription.status);

  // A customer's first paid subscription: active (not a trial or an
  // unfinished payment) and nothing before it. Renewals and plan changes
  // never come through checkout.
  const previous = await findSubscriptionByUserId(userId);
  const isFirstPaidSubscription =
    !isReplay && status === "active" && hasNeverPaid(previous);
  const welcomeEnabled = process.env.CUSTOMER_WELCOME_ENABLED === "true";

  await upsertSubscriptionForCheckout(userId, {
    stripeSubscriptionId: subscriptionId,
    customerId,
    priceId,
    plan,
    status,
    interval,
    currentPeriodStart,
    currentPeriodEnd,
    ...cancellationOf(stripeSubscription),
    startedAt: new Date(
      (stripeSubscription.start_date ?? Date.now() / 1000) * 1000,
    ),
  });

  log.info("Subscription created", { userId, subscriptionId, plan });

  // Confirm only what is paid for (or in a trial). An incomplete or past-due
  // subscription is linked so its later events land, but nothing is confirmed.
  if (!entitles(status)) return;

  const planConfig = PLANS[plan];

  // Send confirmation email (awaited, but don't fail webhook if email fails)
  let user: Awaited<ReturnType<typeof getUserContactInfo>> = null;
  try {
    user = await getUserContactInfo(userId);

    // With the founder note on, a replayed event sends nothing a second time.
    if (user?.email && !(welcomeEnabled && isReplay)) {
      await sendSubscriptionConfirmation(
        user.email,
        {
          name: user.name || "there",
          plan: planConfig.name,
          interval: interval === "year" ? "yearly" : "monthly",
          price: `$${interval === "year" ? (planConfig as typeof PLANS.basic).yearlyPrice : planConfig.price}`,
          nextBillingDate: currentPeriodEnd.toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
          }),
          ...(welcomeEnabled &&
            isFirstPaidSubscription && {
              founderNote: {
                firstName: user.name?.trim().split(/\s+/)[0] || "there",
              },
            }),
        },
        userId,
      );
      log.info("Subscription confirmation email sent", { userId });
    }
  } catch (emailError) {
    // Log but don't fail the webhook
    log.error("Failed to send subscription confirmation email", emailError, {
      userId,
    });
  }

  // One row on the Customers sheet. postCustomerRow never throws.
  if (isFirstPaidSubscription) {
    await postCustomerRow({
      date: new Date().toISOString(),
      name: user?.name ?? "",
      email: user?.email ?? session.customer_details?.email ?? "",
      plan: planConfig.name,
      amount: (
        (session.amount_total ?? subscriptionItem?.price.unit_amount ?? 0) / 100
      ).toFixed(2),
      currency: (
        session.currency ??
        subscriptionItem?.price.currency ??
        "usd"
      ).toUpperCase(),
      stripeCustomerId: customerId,
    });
  }
}

type DbSubscription = NonNullable<
  Awaited<ReturnType<typeof findSubscriptionByStripeId>>
>;

/**
 * The row an event for `subscriptionId` may write to, and whether it is
 * linked to that subscription.
 *
 * Falls back to the user's row only when it is not linked to any Stripe
 * subscription. If it is linked to another one, it belongs to that one: a
 * late event for an older, since-replaced subscription would otherwise
 * overwrite the plan the customer is paying for now.
 */
async function rowForSubscription(
  subscriptionId: string,
  userId: string | undefined,
): Promise<{ row: DbSubscription; linked: boolean } | null> {
  const linked = await findSubscriptionByStripeId(subscriptionId);
  if (linked) return { row: linked, linked: true };
  if (!userId) return null;
  const userRow = await findSubscriptionByUserId(userId);
  if (userRow && !userRow.stripeSubscriptionId) {
    return { row: userRow, linked: false };
  }
  return null;
}

/**
 * Make a row match Stripe's live subscription.
 *
 * Every subscription and invoice event ends here, with the state read from
 * Stripe at handling time, so the row ends up the same whatever order the
 * events arrive in.
 */
async function applyLiveSubscription(
  target: { row: DbSubscription; linked: boolean },
  live: Stripe.Subscription,
) {
  const { row: dbSubscription, linked } = target;

  if (hasEnded(live.status)) {
    // Never re-link or re-grant from a dead subscription. An unlinked row is
    // already free, or belongs to a checkout not yet handled.
    if (!linked) {
      log.info("Subscription has ended; unlinked row left alone", {
        subscriptionId: live.id,
      });
      return;
    }
    await downgradeSubscriptionToFree(dbSubscription.id);
    log.info("Subscription ended", { subscriptionId: live.id });
    await sendCancellationEmail(dbSubscription);
    return;
  }

  const subscriptionItem = live.items.data[0];
  const priceId = subscriptionItem?.price.id;
  const plan =
    (priceId ? getPlanByPriceId(priceId) : null) || dbSubscription.plan;
  const period = billingPeriodOf(live);

  // Previously a switch with no case for "trialing", "incomplete" or
  // "incomplete_expired", seeded with `let status = dbSubscription.status` —
  // so an unmapped Stripe status silently kept whatever we already had, which
  // was "active". One mapper now serves every handler.
  const currentPeriodEnd = period.end ?? dbSubscription.currentPeriodEnd;
  // A period whose charge was refunded or lost a dispute stays without
  // access until Stripe moves to a new period (handleChargeReversed).
  const status = statusAfterRevocation(
    subscriptionStatusFor(live.status),
    currentPeriodEnd,
    dbSubscription.accessRevokedForPeriodEnd,
  );

  await updateSubscriptionFromStripe(dbSubscription.id, {
    plan,
    status,
    priceId,
    interval:
      subscriptionItem?.price.recurring?.interval || dbSubscription.interval,
    currentPeriodStart: period.start ?? dbSubscription.currentPeriodStart,
    currentPeriodEnd,
    ...cancellationOf(live),
  });

  log.info("Subscription updated", { subscriptionId: live.id, status, plan });
}

/**
 * Handle customer.subscription.created, .updated and .deleted.
 *
 * The payload only says which subscription changed; what it changed to is
 * read from Stripe (see retrieveLiveSubscription).
 */
async function handleSubscriptionChanged(subscription: Stripe.Subscription) {
  const target = await rowForSubscription(
    subscription.id,
    subscription.metadata?.userId,
  );
  if (!target) {
    log.warn("No subscription found", { subscriptionId: subscription.id });
    return;
  }

  const live = await retrieveLiveSubscription(subscription.id);
  await applyLiveSubscription(target, live);
}

/** Tell the customer their paid plan has ended. Never fails the webhook. */
async function sendCancellationEmail(dbSubscription: DbSubscription) {
  try {
    const user = await getUserContactInfo(dbSubscription.userId);

    if (user?.email) {
      // Get the previous plan name for the email
      const previousPlanKey = dbSubscription.plan as keyof typeof PLANS;
      const previousPlan = PLANS[previousPlanKey] || PLANS.basic;

      // Access until is the end of the current period (already passed or now)
      const accessUntil = (
        dbSubscription.currentPeriodEnd ?? new Date()
      ).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });

      await sendSubscriptionCancelled(
        user.email,
        {
          name: user.name || "there",
          plan: previousPlan.name,
          accessUntil,
        },
        dbSubscription.userId,
      );
      log.info("Subscription cancellation email sent", {
        userId: dbSubscription.userId,
      });
    }
  } catch (emailError) {
    // Log but don't fail the webhook
    log.error("Failed to send subscription cancellation email", emailError, {
      userId: dbSubscription.userId,
    });
  }
}

/**
 * Extract subscription ID from invoice (handles both string ID and expanded object)
 */
function getSubscriptionIdFromInvoice(invoice: Stripe.Invoice): string | null {
  // Prefer the canonical invoice.subscription field when present.
  const directSubscription = (
    invoice as unknown as {
      subscription?: string | { id?: string } | null;
    }
  ).subscription;

  if (typeof directSubscription === "string") {
    return directSubscription;
  }
  if (directSubscription && typeof directSubscription === "object") {
    return directSubscription.id || null;
  }

  // Fallback for mocks/fixtures that store subscription under parent details.
  const subscriptionDetails = (
    invoice as unknown as {
      parent?: {
        subscription_details?: { subscription?: unknown } | null;
      } | null;
    }
  ).parent?.subscription_details;

  const subscription = subscriptionDetails?.subscription as
    | string
    | { id?: string }
    | null
    | undefined;

  if (typeof subscription === "string") {
    return subscription;
  }

  return subscription?.id || null;
}

/**
 * Handle invoice.payment_succeeded and invoice.payment_failed.
 *
 * An invoice says a payment happened, not what the subscription now is: a
 * paid invoice can belong to a subscription that has since been cancelled,
 * and a failed retry can arrive after a later one succeeded. So both apply
 * Stripe's live subscription status, and only active or trialing grants
 * access. This used to set "active" or "expired" unconditionally.
 */
async function handleInvoicePayment(invoice: Stripe.Invoice) {
  const subscriptionId = getSubscriptionIdFromInvoice(invoice);

  if (!subscriptionId) return;

  const dbSubscription = await findSubscriptionByStripeId(subscriptionId);
  if (!dbSubscription) return;

  const live = await retrieveLiveSubscription(subscriptionId);
  await applyLiveSubscription({ row: dbSubscription, linked: true }, live);
}

const idOf = (ref: string | { id: string } | null | undefined) =>
  typeof ref === "string" ? ref : (ref?.id ?? null);

/**
 * Handle charge.refunded and charge.dispute.closed (lost).
 *
 * The owner's policy: a full refund or a lost dispute ends paid access; a
 * partial refund keeps it; an open or won dispute changes nothing.
 *
 * Which access: the billing period the charge paid for, and only while it is
 * the subscription's current period. Reversing an older period's charge
 * changes nothing now. The row records the revoked period's end, and every
 * writer of Stripe's live status keeps that period without access
 * (statusAfterRevocation). When a later invoice is paid, Stripe's period end
 * moves past the mark and the live status applies again, so a refund and a
 * renewal cannot fight: whatever order their events arrive in, access ends up
 * granted exactly when the current period is paid and not reversed.
 *
 * Everything is read live from Stripe (charge, the invoice it paid, that
 * invoice's subscription), so a stale payload decides nothing. The Stripe
 * subscription itself is left alone: cancelling it is the owner's call.
 */
async function handleChargeReversed(
  chargeId: string,
  reason: "full refund" | "lost dispute",
) {
  const charge = assertShape<Stripe.Charge>(
    stripeChargeSchema,
    await readStripe(`charge ${chargeId}`, () =>
      stripe.charges.retrieve(chargeId),
    ),
    "live charge",
  );

  if (
    reason === "full refund" &&
    !charge.refunded &&
    charge.amount_refunded < charge.amount
  ) {
    log.info("Partial refund; paid access unchanged", {
      chargeId,
      amount: charge.amount,
      amountRefunded: charge.amount_refunded,
    });
    return;
  }

  const notLinked = (why: string) =>
    log.warn("Reversed charge not linked to a subscription; nothing changed", {
      chargeId,
      reason,
      why,
    });

  // Since API version 2025-03-31 a charge no longer names its invoice; the
  // invoice's payments name the payment intent that paid it.
  const paymentIntentId = idOf(charge.payment_intent);
  if (!paymentIntentId) return notLinked("charge has no payment intent");

  const payments = await readStripe(`payments of ${paymentIntentId}`, () =>
    stripe.invoicePayments.list({
      payment: { type: "payment_intent", payment_intent: paymentIntentId },
      limit: 1,
    }),
  );
  const invoiceId = idOf(payments.data[0]?.invoice);
  if (!invoiceId) return notLinked("no invoice was paid by this charge");

  const invoice = assertShape<Stripe.Invoice>(
    stripeInvoiceSchema,
    await readStripe(`invoice ${invoiceId}`, () =>
      stripe.invoices.retrieve(invoiceId),
    ),
    "live invoice",
  );
  const subscriptionId = getSubscriptionIdFromInvoice(invoice);
  if (!subscriptionId) return notLinked("invoice has no subscription");

  const dbSubscription = await findSubscriptionByStripeId(subscriptionId);
  if (!dbSubscription) return notLinked("no row linked to the subscription");

  const live = await retrieveLiveSubscription(subscriptionId);
  const periodEnd = billingPeriodOf(live).end;
  const paidForCurrentPeriod =
    periodEnd !== null &&
    invoice.lines.data.some(
      (line) => line.period?.end === periodEnd.getTime() / 1000,
    );
  if (!paidForCurrentPeriod) {
    log.info("Reversed charge paid for an earlier period; access unchanged", {
      chargeId,
      reason,
      subscriptionId,
    });
    return;
  }

  await revokeSubscriptionAccess(dbSubscription.id, periodEnd);
  log.warn(
    "Paid access ended for the current period; the Stripe subscription was not cancelled",
    {
      chargeId,
      reason,
      subscriptionId,
      userId: dbSubscription.userId,
      periodEnd: periodEnd.toISOString(),
    },
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.text();
    const headersList = await headers();
    const signature = headersList.get("stripe-signature");

    if (!signature) {
      return NextResponse.json(
        { error: "Missing stripe-signature header" },
        { status: 400 },
      );
    }

    // Verify webhook signature — failures return 400 (not our event to store)
    let event: Stripe.Event;
    try {
      event = await verifyWebhookSignature(body, signature);
    } catch (err) {
      log.error("Signature verification failed", err);
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }

    // Health check: last event seen from Stripe, whatever happens next.
    try {
      await recordWebhookReceived("stripe", event.type, event.id);
    } catch (error) {
      log.warn("Failed to update webhook status", { error });
    }

    // -------------------------------------------------------------------------
    // Phase 1: Claim the event in the ledger (the DLQ table) before any work.
    // Stripe delivers at least once, so the same event id can arrive again,
    // even after its subscription has moved on. Only one delivery of an event
    // runs its handler; once it has succeeded, repeats are acknowledged and
    // skipped. Without a ledger row we cannot tell a repeat from a first
    // delivery, so a ledger failure is answered 500 and Stripe retries.
    // -------------------------------------------------------------------------
    let webhookEventRecord: { id: string; attempts: number };
    try {
      const claim = await claimWebhookEvent({
        id: event.id,
        type: event.type,
        payload: event,
      });
      if (!claim.claimed) {
        if (claim.status === "processed") {
          log.info("Event already processed, skipping", {
            stripeEventId: event.id,
            eventType: event.type,
          });
          return NextResponse.json({ received: true, duplicate: true });
        }
        // Another delivery of this event is being handled right now. A
        // non-2xx makes Stripe come back later, by when it has finished.
        return NextResponse.json(
          { error: "Event is already being processed" },
          { status: 409 },
        );
      }
      webhookEventRecord = claim;
    } catch (ledgerError) {
      log.error("Failed to claim WebhookEvent ledger row", ledgerError, {
        stripeEventId: event.id,
        eventType: event.type,
      });
      return NextResponse.json(
        { error: "Webhook ledger unavailable" },
        { status: 500 },
      );
    }

    // -------------------------------------------------------------------------
    // Phase 2: Dispatch to the event-specific handler.
    // -------------------------------------------------------------------------
    let handlerError: Error | null = null;

    try {
      switch (event.type) {
        case "checkout.session.completed":
          await handleCheckoutSessionCompleted(
            assertShape<Stripe.Checkout.Session>(
              stripeCheckoutSessionSchema,
              event.data.object,
              "checkout session",
            ),
            webhookEventRecord.attempts > 1,
          );
          break;

        case "customer.subscription.created":
        case "customer.subscription.updated":
        case "customer.subscription.deleted":
          await handleSubscriptionChanged(
            assertShape<Stripe.Subscription>(
              stripeSubscriptionSchema,
              event.data.object,
              "subscription",
            ),
          );
          break;

        case "invoice.payment_succeeded":
        case "invoice.payment_failed":
          await handleInvoicePayment(event.data.object as Stripe.Invoice);
          break;

        case "charge.refunded": {
          const charge = assertShape<Stripe.Charge>(
            stripeChargeSchema,
            event.data.object,
            "charge",
          );
          await handleChargeReversed(charge.id, "full refund");
          break;
        }

        case "charge.dispute.closed": {
          const dispute = assertShape<Stripe.Dispute>(
            stripeDisputeSchema,
            event.data.object,
            "dispute",
          );
          if (dispute.status !== "lost") {
            log.info("Dispute closed without a loss; access unchanged", {
              disputeId: dispute.id,
              status: dispute.status,
            });
            break;
          }
          await handleChargeReversed(idOf(dispute.charge)!, "lost dispute");
          break;
        }

        default:
          log.debug("Unhandled event type", { eventType: event.type });
      }
    } catch (err) {
      handlerError = err instanceof Error ? err : new Error(String(err));
    }

    // -------------------------------------------------------------------------
    // Phase 3: Persist the outcome.
    // "processed" on success, "failed" on handler error. A failed event can
    // be claimed again by the next delivery of it.
    // A retryable failure (Stripe could not be read; nothing was written) is
    // answered 500 so Stripe redelivers. Any other failure is answered 200 so
    // Stripe stops retrying — the event is stored for manual replay.
    // -------------------------------------------------------------------------
    try {
      if (handlerError) {
        await markWebhookEventFailed(
          webhookEventRecord.id,
          handlerError.message,
        );
      } else {
        await markWebhookEventProcessed(webhookEventRecord.id);
      }
    } catch (dlqUpdateError) {
      // Left "pending", the claim times out and a redelivery can retake it.
      log.error("Failed to update WebhookEvent DLQ status", dlqUpdateError, {
        stripeEventId: event.id,
        targetStatus: handlerError ? "failed" : "processed",
      });
    }

    if (handlerError instanceof RetryableWebhookError) {
      log.warn("Stripe webhook deferred — Stripe will redeliver", {
        stripeEventId: event.id,
        eventType: event.type,
        attempts: webhookEventRecord.attempts,
        reason: handlerError.message,
      });
      return NextResponse.json(
        { error: "Temporarily unable to process event" },
        { status: 500 },
      );
    }

    if (handlerError) {
      // Alert via Sentry (routed through log.error → Sentry captureException)
      log.error(
        "Stripe webhook handler failed — event stored in DLQ",
        handlerError,
        {
          stripeEventId: event.id,
          webhookEventId: webhookEventRecord.id,
          eventType: event.type,
          attempts: webhookEventRecord.attempts,
        },
      );
    }

    // 200 — if the handler failed, the event is in the DLQ.
    return NextResponse.json({ received: true });
  } catch (error) {
    log.error("Unexpected error in webhook handler", error);
    return NextResponse.json(
      { error: "Webhook handler failed" },
      { status: 500 },
    );
  }
}
