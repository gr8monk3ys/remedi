"use client";

import { cn, formatPrice } from "@/lib/utils";
import type { PlanType } from "@/lib/stripe-config";

interface PlanCardProps {
  plan: PlanType;
  name: string;
  description: string;
  price: number;
  yearlyPrice?: number;
  features: string[];
  isCurrentPlan?: boolean;
  interval?: "monthly" | "yearly";
  onSelect?: () => void;
  onManage?: () => void;
  actionLabel?: string;
  isLoading?: boolean;
  className?: string;
}

/**
 * Plan Card Component
 *
 * Displays a subscription plan with features and pricing.
 */
export function PlanCard({
  plan,
  name,
  description,
  price,
  yearlyPrice,
  features,
  isCurrentPlan = false,
  interval = "monthly",
  onSelect,
  onManage,
  actionLabel,
  isLoading = false,
  className,
}: PlanCardProps) {
  const monthlyEquivalent =
    interval === "yearly" && yearlyPrice ? yearlyPrice / 12 : price;

  if (isLoading) {
    return <PlanCardSkeleton className={className} />;
  }

  return (
    <div
      className={cn(
        "flex flex-col rounded-lg border-2 bg-card p-6",
        isCurrentPlan ? "border-foreground" : "border-card",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-3xl font-extrabold leading-none">{name}</h3>
        {isCurrentPlan && (
          <span className="rounded-sm bg-foreground px-2 py-0.5 text-xs font-bold leading-5 text-background">
            Current Plan
          </span>
        )}
      </div>
      <p className="mt-2 text-sm">{description}</p>

      <div className="mt-5 mb-6">
        {price === 0 ? (
          <p className="condensed tabular text-5xl font-extrabold leading-none">
            Free
          </p>
        ) : (
          <>
            <p className="condensed tabular text-5xl font-extrabold leading-none">
              {formatPrice(monthlyEquivalent)}
              <span className="ml-1 text-sm font-normal text-muted-foreground">
                /mo
              </span>
            </p>
            {interval === "yearly" && yearlyPrice && (
              <p className="mt-1 tabular text-xs text-muted-foreground">
                {formatPrice(yearlyPrice)} billed annually
              </p>
            )}
          </>
        )}
      </div>

      <ul
        className="mb-6 divide-y divide-border border-t border-border text-sm"
        role="list"
      >
        {features.map((feature) => (
          <li key={feature} className="py-1.5">
            {feature}
          </li>
        ))}
      </ul>

      <div className="mt-auto">
        {isCurrentPlan ? (
          onManage ? (
            <button
              onClick={onManage}
              className="w-full rounded-md border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-border-strong hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Manage Subscription
            </button>
          ) : (
            <div className="w-full rounded-md bg-muted px-4 py-2 text-center text-sm font-medium text-muted-foreground">
              Current Plan
            </div>
          )
        ) : (
          <button
            onClick={onSelect}
            disabled={!onSelect}
            className={cn(
              "w-full rounded-md px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              plan === "free" || actionLabel === "Downgrade"
                ? "border border-border bg-card text-foreground hover:bg-muted"
                : "bg-primary text-primary-foreground hover:bg-primary/90",
              !onSelect && "cursor-not-allowed opacity-50",
            )}
          >
            {actionLabel ?? (plan === "free" ? "Downgrade" : "Upgrade")}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Skeleton loader for plan card
 */
export function PlanCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("animate-pulse rounded-lg bg-card p-6", className)}>
      <div className="mb-4 h-8 w-8 rounded-md bg-muted" />
      <div className="mb-2 h-6 w-24 rounded bg-muted" />
      <div className="mb-4 h-4 w-32 rounded bg-muted" />
      <div className="mb-6 h-8 w-20 rounded bg-muted" />
      <div className="mb-6 space-y-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center gap-2">
            <div className="h-4 w-4 rounded bg-muted" />
            <div className="h-4 w-full rounded bg-muted" />
          </div>
        ))}
      </div>
      <div className="h-9 w-full rounded-md bg-muted" />
    </div>
  );
}
