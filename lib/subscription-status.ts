import { parsePlanType, type PlanType } from "@/lib/stripe-config";

/**
 * Our subscription status for a Stripe one.
 *
 * Entitlements are derived from this single field — getEffectivePlanLimits,
 * getTrialStatus and canPerformAction all key off it — so anything that has
 * not actually been paid for must not land on "active". Unknown statuses fall
 * through to "expired" rather than being left alone: failing closed is the
 * right default when money is involved.
 *
 * Shared between the webhook, which writes this on every event, and the
 * reconciliation job, which writes it when an event never arrived. Those two
 * must agree, so there is one mapper rather than one each.
 */
export function subscriptionStatusFor(stripeStatus: string): string {
  switch (stripeStatus) {
    case "active":
      return "active";
    case "trialing":
      return "trialing";
    case "canceled":
      return "cancelled";
    case "paused":
      return "suspended";
    case "past_due":
    case "unpaid":
    case "incomplete":
    case "incomplete_expired":
      return "expired";
    default:
      return "expired";
  }
}

/** Statuses that grant paid entitlements. */
export const ENTITLING_STATUSES = ["active", "trialing"] as const;

/**
 * A status, after any revocation recorded on the row.
 *
 * A full refund or a lost dispute of the charge that paid for a billing
 * period ends paid access for that period, while Stripe keeps the
 * subscription active. The row records the period end that charge covered.
 * While Stripe's current period still ends there, an entitling status becomes
 * "expired"; once Stripe has moved to a new, paid period, it applies again.
 * Every writer of Stripe's live status (the webhook, the reconciliation job)
 * goes through this, so none of them hands a revoked period back.
 */
export function statusAfterRevocation(
  status: string,
  currentPeriodEnd: Date | null,
  accessRevokedForPeriodEnd: Date | null | undefined,
): string {
  const revoked =
    currentPeriodEnd !== null &&
    accessRevokedForPeriodEnd != null &&
    accessRevokedForPeriodEnd.getTime() === currentPeriodEnd.getTime();
  return revoked && (ENTITLING_STATUSES as readonly string[]).includes(status)
    ? "expired"
    : status;
}

/**
 * Whether a row is the free trial that needs no card. It is stored as a
 * "premium" plan, but nothing has been bought: there is no Stripe subscription
 * behind it.
 */
export function isNoCardTrial(
  subscription:
    { status: string; stripeSubscriptionId: string | null } | null | undefined,
): boolean {
  return (
    subscription?.status === "trialing" && !subscription.stripeSubscriptionId
  );
}

/**
 * The plan someone has bought. Pages that sell plans must use this and not
 * `subscription.plan`, or they treat a trial of Premium as Premium already sold
 * and disable the button that buys it.
 */
export function purchasedPlan(
  subscription:
    | { plan: string; status: string; stripeSubscriptionId: string | null }
    | null
    | undefined,
): PlanType {
  return isNoCardTrial(subscription)
    ? "free"
    : parsePlanType(subscription?.plan);
}
