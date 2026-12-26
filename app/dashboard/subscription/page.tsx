import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PLANS } from "@/lib/stripe-config";
import { purchasedPlan } from "@/lib/subscription-status";
import { getTrialStatus } from "@/lib/trial";
import { isStripeConfigured, listCustomerInvoices } from "@/lib/stripe";
import { SubscriptionClient } from "./subscription-client";
import type { Metadata } from "next";
import { createLogger } from "@/lib/logger";

const logger = createLogger("subscription-page");

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Subscription",
  description: "Manage your subscription plan and view usage on Remedi.",
};

/**
 * Subscription Dashboard Page
 *
 * Displays the user's current plan, usage statistics, and plan comparison.
 * Fetches subscription and usage data server-side for fast initial render.
 */
export default async function SubscriptionPage(): Promise<React.JSX.Element | null> {
  const user = await getCurrentUser();

  if (!user) {
    return null;
  }

  const subscription = await prisma.subscription.findUnique({
    where: { userId: user.id },
    select: {
      id: true,
      plan: true,
      status: true,
      interval: true,
      currentPeriodEnd: true,
      cancelAtPeriodEnd: true,
      customerId: true,
      stripeSubscriptionId: true,
    },
  });

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [trial, favoritesCount, searchesToday] = await Promise.all([
    getTrialStatus(user.id),
    prisma.favorite.count({ where: { userId: user.id } }),
    prisma.searchHistory.count({
      where: {
        userId: user.id,
        createdAt: { gte: startOfDay },
      },
    }),
  ]);

  const currentPlan = purchasedPlan(subscription);
  const trialEndsAt =
    trial.isActive && currentPlan === "free" ? trial.endDate : null;
  // Usage is measured against what they can use, which a trial raises.
  const planConfig = PLANS[trialEndsAt ? trial.plan : currentPlan];
  const hasActiveSubscription =
    !!subscription &&
    subscription.status === "active" &&
    currentPlan !== "free";

  let invoicesUnavailable = false;
  let invoices: Array<{
    id: string;
    number: string | null;
    status: string | null;
    currency: string;
    amountDue: number;
    amountPaid: number;
    createdAt: string;
    hostedInvoiceUrl: string | null;
    invoicePdf: string | null;
    periodStart: string | null;
    periodEnd: string | null;
  }> = [];

  if (
    hasActiveSubscription &&
    subscription?.customerId &&
    isStripeConfigured()
  ) {
    try {
      const raw = await listCustomerInvoices(subscription.customerId, {
        limit: 6,
      });
      invoices = raw.map((inv) => ({
        id: inv.id,
        number: inv.number,
        status: inv.status,
        currency: inv.currency,
        amountDue: inv.amountDue,
        amountPaid: inv.amountPaid,
        createdAt: new Date(inv.created * 1000).toISOString(),
        hostedInvoiceUrl: inv.hostedInvoiceUrl,
        invoicePdf: inv.invoicePdf,
        periodStart: inv.periodStart
          ? new Date(inv.periodStart * 1000).toISOString()
          : null,
        periodEnd: inv.periodEnd
          ? new Date(inv.periodEnd * 1000).toISOString()
          : null,
      }));
    } catch (error) {
      // A Stripe outage is not an empty billing history. Rendering it as one
      // tells a paying customer they have never been invoiced.
      logger.error("Could not load invoices from Stripe", error);
      invoicesUnavailable = true;
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-4xl font-extrabold leading-none sm:text-5xl text-foreground">
          Subscription
        </h1>
        <p className="text-muted-foreground mt-1">
          Manage your plan, view usage, and explore available upgrades.
        </p>
      </div>

      {/* Subscription Content */}
      <SubscriptionClient
        currentPlan={currentPlan}
        subscriptionStatus={
          currentPlan === "free" && subscription?.status === "trialing"
            ? null
            : (subscription?.status ?? null)
        }
        trialEndsAt={trialEndsAt?.toISOString() ?? null}
        currentPeriodEnd={subscription?.currentPeriodEnd?.toISOString() ?? null}
        cancelAtPeriodEnd={subscription?.cancelAtPeriodEnd ?? false}
        hasActiveSubscription={hasActiveSubscription}
        invoices={invoices}
        invoicesUnavailable={invoicesUnavailable}
        usage={{
          favorites: {
            current: favoritesCount,
            limit: planConfig.limits.favorites,
          },
          searches: {
            current: searchesToday,
            limit: planConfig.limits.searchesPerDay,
          },
          aiSearches: {
            current: 0,
            limit: planConfig.limits.aiSearches,
          },
        }}
      />
    </div>
  );
}
