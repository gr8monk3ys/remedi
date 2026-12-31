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
import { PLAN_LIMITS, TRIAL_DAYS, type PlanLimits } from "@/lib/stripe-config";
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
          <p className="mt-6 max-w-[64ch] text-base leading-relaxed">
            Remedi does not replace your doctor or pharmacist. Never stop or
            change a medication without asking them. Interaction alerts cover
            the interactions in our sources, not every one, so always check with
            your pharmacist.
          </p>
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
    // Words as well as the icon: an icon alone reads as a blank cell to
    // anything that reads the page as text.
    return value ? (
      <>
        <Check className="h-5 w-5" aria-hidden="true" />
        <span className="sr-only">Included</span>
      </>
    ) : (
      <>
        <Minus className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
        <span className="sr-only">Not included</span>
      </>
    );
  }

  return <span className="tabular">{value}</span>;
}

type Cell = string | boolean;

/**
 * One row's value per plan. Rows backed by a limit read it from PLAN_LIMITS,
 * the same numbers the app enforces, so the table cannot drift from them.
 */
const perPlan = (
  value: (limits: PlanLimits) => Cell,
): { free: Cell; basic: Cell; premium: Cell } => ({
  free: value(PLAN_LIMITS.FREE),
  basic: value(PLAN_LIMITS.BASIC),
  premium: value(PLAN_LIMITS.PREMIUM),
});

const count = (n: number, unit = ""): Cell =>
  n === -1 ? "Unlimited" : n === 0 ? false : `${n}${unit}`;

const featureComparison = [
  {
    name: "Daily searches",
    ...perPlan((l) => count(l.maxSearchesPerDay)),
  },
  { name: "Saved favorites", ...perPlan((l) => count(l.maxFavorites)) },
  {
    name: "AI-powered searches",
    ...perPlan((l) => count(l.maxAiSearchesPerDay, "/day")),
  },
  { name: "Health profile", free: "Basic", basic: "Full", premium: "Full" },
  {
    name: "Medication cabinet",
    ...perPlan((l) => count(l.maxMedications, " meds")),
  },
  {
    name: "Interaction alerts (our sources, not a complete list)",
    ...perPlan((l) => l.canViewCabinetInteractions),
  },
  {
    name: "Personalized search",
    ...perPlan((l) => l.hasPersonalizedSearch),
  },
  { name: "Remedy tracking journal", ...perPlan((l) => l.canTrackJournal) },
  {
    name: "Journal charts of your own ratings",
    free: false,
    basic: "Per remedy",
    premium: "Cross-remedy",
  },
  {
    name: "AI remedy reports",
    ...perPlan((l) => count(l.maxReportsPerMonth, "/month")),
  },
  {
    name: "Weekly digest",
    free: "Generic",
    basic: "Personalized",
    premium: "Full + AI journal summary",
  },
  { name: "Search history", ...perPlan((l) => l.canAccessHistory) },
  {
    name: "Compare remedies",
    ...perPlan((l) => l.canCompare && `Up to ${l.maxCompareItems}`),
  },
  { name: "Export data", ...perPlan((l) => l.canExport) },
  { name: "Priority support", ...perPlan((l) => l.prioritySupport) },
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
      "Annual billing is paid in full up front, once a year, and costs 20% less than twelve monthly payments.",
  },
  {
    question: "Is my data secure?",
    answer:
      "Your data travels over HTTPS, sign-in is handled by Clerk, and we never sell your data. You can delete your account and its data at any time from Settings. On a paid plan or the trial, you can also export it as a file.",
  },
];
