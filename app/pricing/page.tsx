export const dynamic = "force-dynamic";

/**
 * Pricing Page
 *
 * A comprehensive pricing page with:
 * - Visual plan comparison
 * - Annual billing discount (20% off)
 * - FAQ section
 */

import { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Check, Minus, Plus } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parsePlanType, type PlanType } from "@/lib/stripe";
import { TRIAL_DAYS } from "@/lib/stripe-config";
import { getTrialStatus } from "@/lib/trial";
import { PricingClient } from "./pricing-client";

export const metadata: Metadata = pageMetadata({
  path: "/pricing",
  title: "Pricing",
  description:
    "Remedi's Free, Basic and Premium plans: what each one includes, what it costs, and a free 7-day Premium trial with no card.",
});

export default async function PricingPage() {
  const user = await getCurrentUser();

  let currentPlan: PlanType = "free";
  // Every new account gets the trial, so a visitor without one is offered it.
  let trialEligible = !user;
  let hasActiveSubscription = false;

  if (user) {
    // Get subscription status
    const subscription = await prisma.subscription.findUnique({
      where: { userId: user.id },
      select: { plan: true, status: true, stripeSubscriptionId: true },
    });

    if (subscription?.status === "active") {
      currentPlan = parsePlanType(subscription.plan);
    }

    hasActiveSubscription = !!subscription?.stripeSubscriptionId;

    // Check trial eligibility
    const trialStatus = await getTrialStatus(user.id);
    trialEligible = trialStatus.isEligible;
  }

  return (
    <main className="px-4 pt-14 md:px-8">
      <div className="mx-auto max-w-6xl">
        <section className="pt-12 pb-10 md:pt-16">
          <h1 className="text-5xl font-extrabold leading-[0.95] md:text-7xl">
            Simple, transparent pricing
          </h1>
          <p className="mt-4 max-w-[58ch] text-lg leading-relaxed">
            Choose the plan that fits how you use Remedi. Every account can try
            Premium free once, for {TRIAL_DAYS} days. No card needed.
          </p>
        </section>

        <section className="pb-20">
          <PricingClient
            currentPlan={currentPlan}
            hasActiveSubscription={hasActiveSubscription}
            trialEligible={trialEligible}
            isAuthenticated={!!user}
          />
        </section>

        <section className="pb-20">
          <h2 className="text-4xl font-extrabold leading-none sm:text-5xl">
            Everything in each plan
          </h2>
          <div className="mt-6 overflow-x-auto rounded-lg bg-card">
            <table className="w-full text-base">
              <thead>
                <tr className="condensed border-b-2 border-foreground text-xl font-extrabold">
                  <th className="px-4 py-3 text-left sm:px-6">Feature</th>
                  <th className="px-4 py-3 text-left">Free</th>
                  <th className="px-4 py-3 text-left">Basic</th>
                  <th className="px-4 py-3 text-left">Premium</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {featureComparison.map((feature) => (
                  <tr key={feature.name}>
                    <td className="px-4 py-2.5 font-semibold sm:px-6">
                      {feature.name}
                    </td>
                    <td className="px-4 py-2.5">
                      <FeatureValue value={feature.free} />
                    </td>
                    <td className="px-4 py-2.5">
                      <FeatureValue value={feature.basic} />
                    </td>
                    <td className="px-4 py-2.5">
                      <FeatureValue value={feature.premium} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="grid gap-8 pb-24 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
          <h2 className="text-4xl font-extrabold leading-none sm:text-5xl">
            Questions about paying
          </h2>
          <div className="rounded-lg bg-card">
            {faqs.map((faq) => (
              <details
                key={faq.question}
                className="group border-t border-border px-5 first:border-t-0 sm:px-6"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-bold underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
                  {faq.question}
                  <Plus
                    className="h-5 w-5 shrink-0 transition-transform group-open:rotate-45"
                    aria-hidden="true"
                  />
                </summary>
                <p className="max-w-[64ch] pb-5 text-base leading-relaxed">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}

function FeatureValue({ value }: { value: string | boolean }) {
  if (typeof value === "boolean") {
    return value ? (
      <Check className="h-5 w-5" aria-label="Included" />
    ) : (
      <Minus
        className="h-5 w-5 text-muted-foreground"
        aria-label="Not included"
      />
    );
  }

  return <span className="tabular">{value}</span>;
}

// Feature comparison data
const featureComparison = [
  { name: "Daily searches", free: "5", basic: "100", premium: "Unlimited" },
  { name: "Saved favorites", free: "3", basic: "50", premium: "Unlimited" },
  {
    name: "AI-powered searches",
    free: false,
    basic: "10/day",
    premium: "50/day",
  },
  {
    name: "Health profile",
    free: "Basic",
    basic: "Full",
    premium: "Full",
  },
  {
    name: "Medication cabinet",
    free: "3 meds",
    basic: "20 meds",
    premium: "Unlimited",
  },
  {
    name: "Auto-interaction alerts",
    free: false,
    basic: true,
    premium: true,
  },
  {
    name: "Personalized search",
    free: false,
    basic: true,
    premium: true,
  },
  {
    name: "Remedy tracking journal",
    free: false,
    basic: true,
    premium: true,
  },
  {
    name: "Effectiveness charts",
    free: false,
    basic: "Per remedy",
    premium: "Cross-remedy",
  },
  {
    name: "AI remedy reports",
    free: false,
    basic: "2/month",
    premium: "Unlimited",
  },
  {
    name: "AI-powered journal insights",
    free: false,
    basic: false,
    premium: true,
  },
  {
    name: "Weekly digest",
    free: "Generic",
    basic: "Personalized",
    premium: "Full + AI insights",
  },
  { name: "Search history", free: false, basic: true, premium: true },
  {
    name: "Compare remedies",
    free: false,
    basic: "Up to 4",
    premium: "Up to 10",
  },
  { name: "Export data", free: false, basic: true, premium: true },
  { name: "Priority support", free: false, basic: false, premium: true },
];

// FAQ data
const faqs = [
  {
    question: "Can I cancel my subscription at any time?",
    answer:
      "Yes, you can cancel your subscription at any time from your billing settings. You'll continue to have access to premium features until the end of your current billing period.",
  },
  {
    question: "What payment methods do you accept?",
    answer:
      "We accept all major credit cards including Visa, Mastercard, American Express, and Discover. We also support Apple Pay and Google Pay where available.",
  },
  {
    question: "Is there a free trial available?",
    answer: `Yes. Each account can try Premium free once, for ${TRIAL_DAYS} days. No card is needed, and nothing is charged when it ends: you go back to Free unless you subscribe.`,
  },
  {
    question: "What happens when I upgrade or downgrade?",
    answer:
      "When you upgrade, you'll immediately get access to the new features. When you downgrade, your current plan continues until the end of your billing period, then switches to the new plan.",
  },
  {
    question: "How does the annual billing discount work?",
    answer:
      "When you choose annual billing, you get 20% off compared to monthly billing.",
  },
  {
    question: "Is my data secure?",
    answer:
      "Absolutely. We use industry-standard encryption and security practices. Your data is never sold to third parties, and you can export or delete your data at any time.",
  },
];
