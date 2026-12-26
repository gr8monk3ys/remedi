export const dynamic = "force-dynamic";

/**
 * Billing Page
 *
 * Displays subscription plans and allows users to manage their billing.
 */

import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PLANS } from "@/lib/stripe";
import { TRIAL_DAYS } from "@/lib/stripe-config";
import {
  ENTITLING_STATUSES,
  isNoCardTrial,
  purchasedPlan,
} from "@/lib/subscription-status";
import { getTrialStatus } from "@/lib/trial";
import { BillingClient } from "./billing-client";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Billing & Subscription",
  description: "Manage your Remedi subscription and billing settings",
};

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; canceled?: string }>;
}) {
  const user = await getCurrentUser();
  const params = await searchParams;

  if (!user) {
    redirect("/sign-in?redirect_url=/billing");
  }

  // Get user's subscription
  const subscription = await prisma.subscription.findUnique({
    where: { userId: user.id },
  });

  const currentPlan = purchasedPlan(subscription);
  const noCardTrial = isNoCardTrial(subscription);
  const trial = noCardTrial ? await getTrialStatus(user.id) : null;
  const trialEndDate = trial?.isActive ? trial.endDate : null;
  const planDetails = PLANS[currentPlan] || PLANS.free;

  // Entitlement as the rest of the app derives it: a paid plan whose status
  // actually grants it. ENTITLING_STATUSES is the same list canPerformAction
  // and getEffectivePlanLimits key off, so the banner cannot drift from what
  // the user can really do.
  const subscriptionIsLive =
    currentPlan !== "free" &&
    !!subscription?.status &&
    (ENTITLING_STATUSES as readonly string[]).includes(subscription.status);

  return (
    <main className="min-h-screen px-4 pt-24 pb-16 md:px-8">
      <div className="container mx-auto px-4 max-w-6xl">
        {/*
          Stripe redirects here the instant checkout completes, which is
          usually before the webhook that activates the subscription has
          landed. Asserting "your subscription is now active" from the query
          string alone put that sentence directly above "Current Plan: Free",
          and anyone could produce it by visiting /billing?success=true.

          The claim is now made only when our own record supports it. When it
          does not, the page says what is actually true — the payment went
          through and confirmation is still in flight — rather than either
          lying or implying the payment failed.
        */}
        {params.success === "true" &&
          (subscriptionIsLive ? (
            <div className="mb-8 rounded-md border border-primary/30 bg-primary/5 p-4">
              <p className="text-sm font-medium text-foreground">
                Payment successful! Your subscription is now active.
              </p>
            </div>
          ) : (
            <div
              role="status"
              className="mb-8 rounded-md border border-primary/30 bg-primary/5 p-4"
            >
              <p className="text-sm font-medium text-foreground">
                Thanks — we have your payment.
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                We are still confirming it with our payment provider, so your
                plan below may take a few moments to update. Refresh this page
                shortly; nothing further is needed from you.
              </p>
            </div>
          ))}
        {params.canceled === "true" && (
          <div className="mb-8 rounded-md border border-warning/30 bg-warning/5 p-4">
            <p className="text-sm font-medium text-foreground">
              Payment was canceled. You can try again when ready.
            </p>
          </div>
        )}

        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-extrabold leading-none sm:text-5xl text-foreground mb-4">
            Choose Your Plan
          </h1>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Get access to more features and unlock the full potential of Remedi.
          </p>
        </div>

        {/* Current Plan Banner */}
        <div className="mb-8 p-6 bg-card rounded-lg">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Current Plan</p>
              <p className="text-2xl font-semibold text-foreground">
                {trialEndDate ? "Premium free trial" : planDetails.name}
              </p>
              {noCardTrial ? (
                <p className="text-sm text-muted-foreground">
                  {trialEndDate
                    ? "You will go back to Free when it ends, unless you subscribe."
                    : "Your free trial has ended. Subscribe to get Premium back."}
                </p>
              ) : (
                subscription?.status &&
                subscription.status !== "active" && (
                  <p className="text-sm text-destructive">
                    Status: {subscription.status}
                  </p>
                )
              )}
              {subscription?.cancelAtPeriodEnd && (
                <p className="text-sm text-warning">Cancels at period end</p>
              )}
            </div>
            {trialEndDate && (
              <div className="md:text-right">
                <p className="text-sm text-muted-foreground">Trial ends</p>
                <p className="text-lg font-medium text-foreground">
                  {formatDate(trialEndDate)}
                </p>
              </div>
            )}
            {subscription?.currentPeriodEnd && currentPlan !== "free" && (
              <div className="text-right">
                <p className="text-sm text-muted-foreground">
                  Next billing date
                </p>
                <p className="text-lg font-medium text-foreground">
                  {formatDate(subscription.currentPeriodEnd)}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Plans Grid */}
        <BillingClient
          currentPlan={currentPlan}
          hasActiveSubscription={!!subscription?.stripeSubscriptionId}
          onFreeTrial={trialEndDate !== null}
        />

        {/* FAQ Section */}
        <div className="mt-16">
          <h2 className="text-3xl font-extrabold leading-none text-foreground mb-6 text-center">
            Frequently Asked Questions
          </h2>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-card rounded-lg p-6">
              <h3 className="font-semibold text-foreground mb-2">
                Can I cancel anytime?
              </h3>
              <p className="text-muted-foreground">
                Yes, you can cancel your subscription at any time. You will
                continue to have access until the end of your billing period.
              </p>
            </div>
            <div className="bg-card rounded-lg p-6">
              <h3 className="font-semibold text-foreground mb-2">
                What payment methods do you accept?
              </h3>
              <p className="text-muted-foreground">
                We accept all major credit cards including Visa, Mastercard,
                American Express, and Discover.
              </p>
            </div>
            <div className="bg-card rounded-lg p-6">
              <h3 className="font-semibold text-foreground mb-2">
                Is there a free trial?
              </h3>
              <p className="text-muted-foreground">
                Each account can try Premium free once, for {TRIAL_DAYS} days,
                with no card. Start it from the pricing page.
              </p>
            </div>
            <div className="bg-card rounded-lg p-6">
              <h3 className="font-semibold text-foreground mb-2">
                Can I change plans later?
              </h3>
              <p className="text-muted-foreground">
                Yes, you can upgrade or downgrade your plan at any time. Changes
                take effect on your next billing cycle.
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
