/**
 * Stripe Webhook Handler
 *
 * Processes Stripe webhook events for subscription management.
 * Handles subscription creation, updates, cancellation, and payment events.
 *
 * POST /api/webhooks/stripe
 */

import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import Stripe from "stripe";
import { stripe, getPlanByPriceId, PLANS } from "@/lib/stripe";
import {
  findSubscriptionByStripeId,
  findSubscriptionByUserId,
  upsertSubscriptionForCheckout,
  markUserTrialUsed,
  updateSubscriptionFromStripe,
  downgradeSubscriptionToFree,
  setSubscriptionStatus,
  getUserContactInfo,
  recordWebhookEventAttempt,
  markWebhookEventProcessed,
  markWebhookEventFailed,
  recordWebhookReceived,
} from "@/lib/db";
import { subscriptionStatusFor } from "@/lib/subscription-status";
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
 * Handle checkout.session.completed event
 * Idempotent: checks if subscription already exists before creating.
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

  // Idempotency check: skip if already processed
  const existing = await findSubscriptionByStripeId(subscriptionId);
  if (existing && existing.status === "active") {
    log.info("Subscription already processed, skipping", { subscriptionId });
    return;
  }

  // Get subscription details from Stripe
  const stripeSubscription =
    await stripe.subscriptions.retrieve(subscriptionId);
  const subscriptionItem = stripeSubscription.items.data[0];
  const priceId = subscriptionItem?.price.id;
  const plan = priceId ? getPlanByPriceId(priceId) : "basic";

  // Billing period is stored on the subscription, but some test fixtures (or
  // older mocks) may place it on the subscription item. Support both.
  const subscriptionLevelBilling = stripeSubscription as unknown as {
    current_period_start?: number | null;
    current_period_end?: number | null;
  };
  const currentPeriodStartUnix =
    subscriptionLevelBilling.current_period_start ??
    subscriptionItem?.current_period_start ??
    null;
  const currentPeriodEndUnix =
    subscriptionLevelBilling.current_period_end ??
    subscriptionItem?.current_period_end ??
    null;
  const currentPeriodStart = currentPeriodStartUnix
    ? new Date(currentPeriodStartUnix * 1000)
    : new Date();
  const currentPeriodEnd = currentPeriodEndUnix
    ? new Date(currentPeriodEndUnix * 1000)
    : new Date();

  // Reflect what Stripe actually says, rather than assuming "active".
  //
  // This used to hardcode `status: "active"` without consulting
  // `stripeSubscription.status` or `session.payment_status`. Every entitlement
  // check keys off exactly that field, so a subscription that had never
  // produced a paid invoice — a trial, or one left `incomplete` because SCA
  // was never completed — granted full paid limits indefinitely.
  const status = subscriptionStatusFor(stripeSubscription.status);

  // A Stripe-native trial is a real trial and has to burn the one free trial
  // this account gets. The checkout path granted `trial_period_days` while
  // leaving `hasUsedTrial` false, which meant the trial could be taken again
  // and again by cancelling and re-subscribing.
  //
  // getTrialStatus() requires BOTH status "trialing" and trialEndDate to treat
  // a trial as active, so the dates are written here too — without them a
  // legitimate Stripe trial would be entitled to nothing.
  if (stripeSubscription.status === "trialing") {
    const trialStart = stripeSubscription.trial_start;
    const trialEnd = stripeSubscription.trial_end;
    await markUserTrialUsed(userId, {
      trialStartDate: trialStart ? new Date(trialStart * 1000) : undefined,
      trialEndDate: trialEnd ? new Date(trialEnd * 1000) : undefined,
    });
  }

  // A customer's first paid subscription: active (not a trial or an
  // unfinished payment) and nothing before it. Renewals and plan changes
  // never come through checkout.
  const previous = await findSubscriptionByUserId(userId);
  const isFirstPaidSubscription =
    !isReplay && status === "active" && hasNeverPaid(previous);
  const welcomeEnabled = process.env.CUSTOMER_WELCOME_ENABLED === "true";

  // Update subscription in database
  await upsertSubscriptionForCheckout(userId, {
    stripeSubscriptionId: subscriptionId,
    customerId,
    priceId,
    plan: plan || "basic",
    status,
    interval: subscriptionItem?.price.recurring?.interval || "month",
    currentPeriodStart,
    currentPeriodEnd,
    startedAt: new Date(
      (stripeSubscription.start_date ?? Date.now() / 1000) * 1000,
    ),
  });

  log.info("Subscription created", {
    userId,
    subscriptionId,
    plan: plan || "basic",
  });

  const planKey = (plan || "basic") as keyof typeof PLANS;
  const planConfig = PLANS[planKey];

  // Send confirmation email (awaited, but don't fail webhook if email fails)
  let user: Awaited<ReturnType<typeof getUserContactInfo>> = null;
  try {
    user = await getUserContactInfo(userId);

    // With the founder note on, a replayed event sends nothing a second time.
    if (user?.email && !(welcomeEnabled && isReplay)) {
      const interval = subscriptionItem?.price.recurring?.interval || "month";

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

/**
 * Handle customer.subscription.updated event
 */
async function handleSubscriptionUpdated(subscription: Stripe.Subscription) {
  const userId = subscription.metadata?.userId;
  const subscriptionId = subscription.id;

  // Find subscription by Stripe subscription ID if no userId in metadata
  let dbSubscription = await findSubscriptionByStripeId(subscriptionId);

  if (!dbSubscription && userId) {
    dbSubscription = await findSubscriptionByUserId(userId);
  }

  if (!dbSubscription) {
    log.warn("No subscription found", { subscriptionId });
    return;
  }

  const subscriptionItem = subscription.items.data[0];
  const priceId = subscriptionItem?.price.id;
  const plan = priceId ? getPlanByPriceId(priceId) : dbSubscription.plan;

  const subscriptionLevelBilling = subscription as unknown as {
    current_period_start?: number | null;
    current_period_end?: number | null;
  };
  const currentPeriodStartUnix =
    subscriptionLevelBilling.current_period_start ??
    subscriptionItem?.current_period_start ??
    null;
  const currentPeriodEndUnix =
    subscriptionLevelBilling.current_period_end ??
    subscriptionItem?.current_period_end ??
    null;
  const currentPeriodStart = currentPeriodStartUnix
    ? new Date(currentPeriodStartUnix * 1000)
    : dbSubscription.currentPeriodStart;
  const currentPeriodEnd = currentPeriodEndUnix
    ? new Date(currentPeriodEndUnix * 1000)
    : dbSubscription.currentPeriodEnd;

  // Previously a switch with no case for "trialing", "incomplete" or
  // "incomplete_expired", seeded with `let status = dbSubscription.status` —
  // so an unmapped Stripe status silently kept whatever we already had, which
  // was "active". One mapper now serves both handlers.
  const status = subscriptionStatusFor(subscription.status);

  await updateSubscriptionFromStripe(dbSubscription.id, {
    plan: plan || dbSubscription.plan,
    status,
    priceId,
    interval:
      subscriptionItem?.price.recurring?.interval || dbSubscription.interval,
    currentPeriodStart,
    currentPeriodEnd,
    // The billing portal schedules a period-end cancel via `cancel_at` and
    // leaves `cancel_at_period_end` false.
    cancelAtPeriodEnd:
      subscription.cancel_at_period_end || Boolean(subscription.cancel_at),
    cancelledAt: subscription.canceled_at
      ? new Date(subscription.canceled_at * 1000)
      : null,
  });

  log.info("Subscription updated", {
    subscriptionId,
    status,
    plan: plan || dbSubscription.plan,
  });
}

/**
 * Handle customer.subscription.deleted event
 */
async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  const subscriptionId = subscription.id;

  const dbSubscription = await findSubscriptionByStripeId(subscriptionId);

  if (!dbSubscription) {
    log.warn("No subscription found", { subscriptionId });
    return;
  }

  // Downgrade to free plan
  await downgradeSubscriptionToFree(dbSubscription.id);

  log.info("Subscription deleted", { subscriptionId });

  // Send cancellation email (fire and forget - don't fail webhook if email fails)
  try {
    const user = await getUserContactInfo(dbSubscription.userId);

    if (user?.email) {
      // Get the previous plan name for the email
      const previousPlanKey = dbSubscription.plan as keyof typeof PLANS;
      const previousPlan = PLANS[previousPlanKey] || PLANS.basic;

      // Access until is the end of the current period (already passed or now)
      const accessUntil = dbSubscription.currentPeriodEnd
        ? dbSubscription.currentPeriodEnd.toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
          })
        : new Date().toLocaleDateString("en-US", {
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
 * Handle invoice.payment_succeeded event
 */
async function handleInvoicePaymentSucceeded(invoice: Stripe.Invoice) {
  const subscriptionId = getSubscriptionIdFromInvoice(invoice);

  if (!subscriptionId) return;

  const dbSubscription = await findSubscriptionByStripeId(subscriptionId);

  if (dbSubscription) {
    await setSubscriptionStatus(dbSubscription.id, "active");
  }

  log.info("Payment succeeded", { subscriptionId });
}

/**
 * Handle invoice.payment_failed event
 */
async function handleInvoicePaymentFailed(invoice: Stripe.Invoice) {
  const subscriptionId = getSubscriptionIdFromInvoice(invoice);

  if (!subscriptionId) return;

  const dbSubscription = await findSubscriptionByStripeId(subscriptionId);

  if (dbSubscription) {
    await setSubscriptionStatus(dbSubscription.id, "expired");
  }

  log.warn("Payment failed", { subscriptionId });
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

    // -------------------------------------------------------------------------
    // Phase 1: Record the event in the DLQ table before doing any work.
    // Using upsert so replayed events (same stripeEventId) are idempotent.
    // -------------------------------------------------------------------------
    let webhookEventRecord: { id: string; attempts: number } | null = null;
    try {
      webhookEventRecord = await recordWebhookEventAttempt({
        id: event.id,
        type: event.type,
        payload: event,
      });
    } catch (dlqWriteError) {
      // If we cannot write to the DLQ we still want to attempt processing
      // (fail open), but we warn loudly so this is surfaced in Sentry.
      log.error("Failed to write WebhookEvent DLQ record", dlqWriteError, {
        stripeEventId: event.id,
        eventType: event.type,
      });
    }

    // -------------------------------------------------------------------------
    // Phase 2: Dispatch to the event-specific handler.
    // -------------------------------------------------------------------------
    let handlerError: Error | null = null;

    try {
      switch (event.type) {
        case "checkout.session.completed":
          await handleCheckoutSessionCompleted(
            event.data.object as Stripe.Checkout.Session,
            (webhookEventRecord?.attempts ?? 1) > 1,
          );
          break;

        case "customer.subscription.created":
        case "customer.subscription.updated":
          await handleSubscriptionUpdated(
            event.data.object as Stripe.Subscription,
          );
          break;

        case "customer.subscription.deleted":
          await handleSubscriptionDeleted(
            event.data.object as Stripe.Subscription,
          );
          break;

        case "invoice.payment_succeeded":
          await handleInvoicePaymentSucceeded(
            event.data.object as Stripe.Invoice,
          );
          break;

        case "invoice.payment_failed":
          await handleInvoicePaymentFailed(event.data.object as Stripe.Invoice);
          break;

        default:
          log.debug("Unhandled event type", { eventType: event.type });
      }
    } catch (err) {
      handlerError = err instanceof Error ? err : new Error(String(err));
    }

    // -------------------------------------------------------------------------
    // Phase 3: Persist the outcome.
    // "processed" on success, "failed" on handler error.
    // We return HTTP 200 in both cases so Stripe stops retrying — the event
    // is safely stored for manual replay when status="failed".
    // -------------------------------------------------------------------------
    if (webhookEventRecord) {
      try {
        if (handlerError) {
          await markWebhookEventFailed(
            webhookEventRecord.id,
            handlerError.message,
          );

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
        } else {
          await markWebhookEventProcessed(webhookEventRecord.id);
        }
      } catch (dlqUpdateError) {
        // DLQ status update failed — log loudly but do not change the HTTP
        // response code (Stripe should not retry based on our internal state).
        log.error("Failed to update WebhookEvent DLQ status", dlqUpdateError, {
          stripeEventId: event.id,
          targetStatus: handlerError ? "failed" : "processed",
        });
      }
    }

    // -------------------------------------------------------------------------
    // Update the lightweight WebhookStatus health-check record (last-seen).
    // -------------------------------------------------------------------------
    try {
      await recordWebhookReceived("stripe", event.type, event.id);
    } catch (error) {
      log.warn("Failed to update webhook status", { error });
    }

    // Always return 200 — if the handler failed, the event is in the DLQ.
    return NextResponse.json({ received: true });
  } catch (error) {
    log.error("Unexpected error in webhook handler", error);
    return NextResponse.json(
      { error: "Webhook handler failed" },
      { status: 500 },
    );
  }
}
