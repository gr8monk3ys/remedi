"use client";

/**
 * Pricing Plan Cards
 *
 * Renders the three-column grid of Free / Basic / Premium pricing cards.
 */

import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PLANS, TRIAL_DAYS, type PlanType } from "@/lib/stripe-config";
import { cn, formatPrice } from "@/lib/utils";

interface PricingCardsProps {
  currentPlan: PlanType;
  isYearly: boolean;
  loading: string | null;
  trialEligible: boolean;
  onCheckout: (plan: PlanType) => void;
  onStartTrial: () => void;
  /** Opens the billing portal so a paid user can move back to Free. */
  onDowngrade: () => void;
  /** Set for visitors without an account, who are not on any plan yet. */
  onCreateAccount?: () => void;
}

/**
 * The price a card headlines is the amount charged for one billing period, so
 * a yearly plan shows its yearly total, with the monthly equivalent beneath.
 */
function paidPrice(
  plan: { price: number; yearlyPrice: number },
  isYearly: boolean,
) {
  return isYearly
    ? {
        price: formatPrice(plan.yearlyPrice),
        per: "/year",
        note: `${formatPrice(plan.yearlyPrice / 12)} a month, billed once a year`,
      }
    : { price: formatPrice(plan.price), per: "/month" };
}

export function PricingCards({
  currentPlan,
  isYearly,
  loading,
  trialEligible,
  onCheckout,
  onStartTrial,
  onDowngrade,
  onCreateAccount,
}: PricingCardsProps) {
  const showTrial = trialEligible && currentPlan === "free";

  return (
    <div className="grid gap-3 md:grid-cols-3">
      {/* Free Plan */}
      <PlanShell
        name={PLANS.free.name}
        description={PLANS.free.description}
        price="$0"
        per="/month"
        features={PLANS.free.features}
        action={
          onCreateAccount ? (
            <Button
              variant="outline"
              className="w-full"
              onClick={onCreateAccount}
            >
              Create Free Account
            </Button>
          ) : (
            <Button
              variant="outline"
              className="w-full"
              onClick={currentPlan === "free" ? undefined : onDowngrade}
              disabled={currentPlan === "free" || loading === "free"}
            >
              {currentPlan === "free" ? "Current Plan" : "Downgrade"}
            </Button>
          )
        }
      />

      {/* Basic Plan */}
      <PlanShell
        name={PLANS.basic.name}
        description={PLANS.basic.description}
        {...paidPrice(PLANS.basic, isYearly)}
        features={PLANS.basic.features}
        action={
          <Button
            className="w-full"
            variant={currentPlan === "basic" ? "tonal" : "default"}
            onClick={() => onCheckout("basic")}
            disabled={
              loading === "basic" ||
              currentPlan === "basic" ||
              currentPlan === "premium"
            }
          >
            {loading === "basic" ? (
              <span className="inline-flex shrink-0 animate-spin">
                <Loader2 />
              </span>
            ) : currentPlan === "basic" ? (
              <>
                <Check />
                Current Plan
              </>
            ) : currentPlan === "premium" ? (
              "Included"
            ) : (
              "Get Started"
            )}
          </Button>
        }
      />

      {/* Premium Plan */}
      <PlanShell
        name={PLANS.premium.name}
        description={PLANS.premium.description}
        {...paidPrice(PLANS.premium, isYearly)}
        highlighted
        features={PLANS.premium.features}
        action={
          <div className="space-y-2">
            {showTrial && (
              <Button
                className="w-full"
                onClick={onStartTrial}
                disabled={loading === "trial"}
              >
                {loading === "trial" ? (
                  <span className="inline-flex shrink-0 animate-spin">
                    <Loader2 />
                  </span>
                ) : (
                  <>Start {TRIAL_DAYS}-Day Free Trial</>
                )}
              </Button>
            )}
            <Button
              className="w-full"
              variant={
                currentPlan === "premium"
                  ? "tonal"
                  : showTrial
                    ? "outline"
                    : "default"
              }
              onClick={() => onCheckout("premium")}
              disabled={loading === "premium" || currentPlan === "premium"}
            >
              {loading === "premium" ? (
                <span className="inline-flex shrink-0 animate-spin">
                  <Loader2 />
                </span>
              ) : currentPlan === "premium" ? (
                <>
                  <Check />
                  Current Plan
                </>
              ) : showTrial ? (
                "Subscribe Now"
              ) : (
                "Upgrade to Premium"
              )}
            </Button>
          </div>
        }
      />
    </div>
  );
}

function PlanShell({
  name,
  description,
  price,
  per,
  note,
  features,
  action,
  highlighted = false,
}: {
  name: string;
  description: string;
  price: string;
  per: string;
  note?: string;
  features: readonly string[];
  action: React.ReactNode;
  /** Printed on the fascia green. A layout choice, never a popularity claim. */
  highlighted?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col rounded-lg bg-card p-6 text-card-foreground",
        highlighted && "fascia",
      )}
    >
      {/*
        h2, not h3: the plan cards sit directly under the page's h1 with no
        intervening section heading, so an h3 here skipped a level and failed
        Lighthouse's heading-order audit on /pricing.
      */}
      <h2 className="text-3xl font-extrabold leading-none">{name}</h2>
      <p className="mt-2 text-base md:min-h-14">{description}</p>

      <p className="tabular mt-5 flex items-baseline gap-1.5">
        <span className="condensed text-7xl font-extrabold leading-none">
          {price}
        </span>
        <span className="text-base">{per}</span>
      </p>
      <p className="tabular mt-1 min-h-6 text-sm">{note}</p>

      <div className="mt-4">{action}</div>

      <ul className="mt-6 divide-y divide-border border-t border-border text-base">
        {features.map((feature) => (
          <li key={feature} className="py-2">
            {feature}
          </li>
        ))}
      </ul>
    </div>
  );
}
