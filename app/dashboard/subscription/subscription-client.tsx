"use client";

import { apiClient, ApiClientError } from "@/lib/api/client";
import { useState } from "react";
import { CreditCard, Loader2, Crown, Zap, Sparkles, Check } from "lucide-react";
import { PLANS, YEARLY_DISCOUNT_PERCENT } from "@/lib/stripe-config";
import { UsageProgressList } from "@/components/dashboard/UsageProgress";
import { PlanCard } from "@/components/dashboard/PlanCard";
import type { PlanType } from "@/lib/stripe-config";
import type { UsageData } from "@/types/dashboard";
import { formatDate, formatPrice } from "@/lib/utils";

type InvoiceSummary = {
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
};

interface SubscriptionClientProps {
  currentPlan: PlanType;
  subscriptionStatus: string | null;
  /** End of a running free trial. Nothing is bought yet, so plans stay on sale. */
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  hasActiveSubscription: boolean;
  invoices: InvoiceSummary[];
  /**
   * True when Stripe could not be reached. Distinct from an empty `invoices`,
   * which means Stripe answered and there are none.
   */
  invoicesUnavailable?: boolean;
  usage: {
    favorites: { current: number; limit: number };
    searches: { current: number; limit: number };
    aiSearches: { current: number; limit: number };
  };
}

const planIcons: Record<PlanType, typeof Sparkles> = {
  free: Sparkles,
  basic: Zap,
  premium: Crown,
};

const statusLabels: Record<string, { text: string; className: string }> = {
  trialing: {
    text: "Free trial",
    className: "border-primary/20 bg-primary/10 text-primary",
  },
  active: {
    text: "Active",
    className: "border-primary/20 bg-primary/10 text-primary",
  },
  cancelled: {
    text: "Cancelled",
    className: "border-destructive/25 bg-destructive/10 text-destructive",
  },
  expired: {
    text: "Expired",
    className: "border-transparent bg-muted text-muted-foreground",
  },
  suspended: {
    text: "Suspended",
    className: "border-warning/30 bg-warning/10 text-warning",
  },
};

/**
 * Subscription Client Component
 *
 * Renders the subscription dashboard with current plan details,
 * usage progress bars, plan comparison cards, and billing management.
 */
export function SubscriptionClient({
  currentPlan,
  subscriptionStatus,
  trialEndsAt,
  currentPeriodEnd,
  cancelAtPeriodEnd,
  hasActiveSubscription,
  invoices,
  invoicesUnavailable = false,
  usage,
}: SubscriptionClientProps): React.JSX.Element {
  const [loadingAction, setLoadingAction] = useState<
    PlanType | "manage" | null
  >(null);
  const [billingError, setBillingError] = useState<string | null>(null);
  const [isYearly, setIsYearly] = useState(false);

  const shownPlan: PlanType = trialEndsAt ? "premium" : currentPlan;
  const planConfig = PLANS[shownPlan];
  const PlanIcon = planIcons[shownPlan];
  const shownStatus = trialEndsAt ? "trialing" : subscriptionStatus;
  const status = shownStatus
    ? (statusLabels[shownStatus] ?? statusLabels.expired)
    : null;
  const formattedTrialEnd = trialEndsAt ? formatDate(trialEndsAt) : null;

  const formattedPeriodEnd = currentPeriodEnd
    ? new Date(currentPeriodEnd).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;

  const usageData: UsageData[] = [
    {
      current: usage.favorites.current,
      limit: usage.favorites.limit,
      label: "Favorites",
    },
    {
      current: usage.searches.current,
      limit: usage.searches.limit,
      label: "Searches Today",
    },
    {
      current: usage.aiSearches.current,
      limit: usage.aiSearches.limit,
      label: "AI Searches",
    },
  ];

  const planRank: Record<PlanType, number> = {
    free: 0,
    basic: 1,
    premium: 2,
  };

  const actionLabelForPlan = (targetPlan: PlanType): string | undefined => {
    if (targetPlan === currentPlan) return undefined;

    const targetRank = planRank[targetPlan];
    const currentRank = planRank[currentPlan];

    if (targetRank > currentRank) return "Upgrade";
    if (targetRank < currentRank) return "Downgrade";
    return "Change Plan";
  };

  const formatMoney = (cents: number, currency: string): string => {
    const normalizedCurrency = currency.toUpperCase();
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: normalizedCurrency,
      }).format(cents / 100);
    } catch {
      return formatPrice(cents / 100);
    }
  };

  const handleManageBilling = async (): Promise<void> => {
    if (loadingAction) return;

    setLoadingAction("manage");
    setBillingError(null);

    try {
      const { url } = await apiClient.post<{ url: string }>(
        "/api/billing-portal",
      );
      window.location.href = url;
      return;
    } catch (error) {
      setBillingError(
        error instanceof ApiClientError
          ? error.message
          : "Unable to open the billing portal. Please try again later.",
      );
    } finally {
      setLoadingAction(null);
    }
  };

  const handleCheckout = async (plan: "basic" | "premium"): Promise<void> => {
    if (loadingAction) return;

    setLoadingAction(plan);
    setBillingError(null);

    try {
      const { url } = await apiClient.post<{ url: string }>("/api/checkout", {
        plan,
        interval: isYearly ? "year" : "month",
        source: "dashboard_subscription",
      });
      window.location.href = url;
      return;
    } catch (error) {
      setBillingError(
        error instanceof ApiClientError
          ? error.message
          : "Failed to start checkout. Please try again later.",
      );
    } finally {
      setLoadingAction(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Current Plan Banner */}
      <div className="rounded-lg bg-card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
              <PlanIcon className="h-6 w-6 text-primary" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-3xl font-extrabold leading-none text-foreground">
                  {planConfig.name} Plan
                </h2>
                {status && (
                  <span
                    className={`inline-flex items-center rounded-sm border px-1.5 py-0.5 tabular text-xs font-medium ${status.className}`}
                  >
                    {status.text}
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground mt-0.5">
                {planConfig.description}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-1">
            {!trialEndsAt && planConfig.price > 0 ? (
              <p className="text-2xl font-semibold text-foreground">
                {formatPrice(planConfig.price)}
                <span className="text-sm font-normal text-muted-foreground">
                  /mo
                </span>
              </p>
            ) : (
              <p className="text-2xl font-semibold text-foreground">Free</p>
            )}
            {formattedTrialEnd && (
              <p className="text-xs text-muted-foreground">
                Until {formattedTrialEnd}. Then you go back to Free, unless you
                subscribe.
              </p>
            )}
            {formattedPeriodEnd && (
              <p className="text-xs text-muted-foreground">
                {cancelAtPeriodEnd
                  ? `Cancels on ${formattedPeriodEnd}`
                  : `Renews on ${formattedPeriodEnd}`}
              </p>
            )}
          </div>
        </div>

        {cancelAtPeriodEnd && (
          <div className="mt-4 rounded-md border border-warning/30 bg-warning/5 p-3">
            <p className="text-sm text-foreground">
              Your subscription is set to cancel at the end of the current
              billing period. You will retain access until {formattedPeriodEnd}.
            </p>
          </div>
        )}
      </div>

      {/* Usage Progress */}
      <UsageProgressList usages={usageData} title="Current Usage" />

      {/* Plan Comparison */}
      <div>
        <h3 className="text-xl font-bold leading-tight text-foreground mb-4">
          Available Plans
        </h3>
        <div className="flex justify-center mb-6">
          <div className="inline-flex rounded-md border border-border bg-card p-1">
            <button
              type="button"
              onClick={() => setIsYearly(false)}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                !isYearly
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setIsYearly(true)}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                isYearly
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Yearly{" "}
              <span className="ml-1 tabular text-xs font-medium text-primary">
                Save {YEARLY_DISCOUNT_PERCENT}%
              </span>
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(Object.keys(PLANS) as PlanType[]).map((planKey) => {
            const plan = PLANS[planKey];
            const onSelect =
              planKey === currentPlan
                ? undefined
                : hasActiveSubscription
                  ? handleManageBilling
                  : planKey === "basic" || planKey === "premium"
                    ? () => void handleCheckout(planKey)
                    : undefined;

            return (
              <PlanCard
                key={planKey}
                plan={planKey}
                name={plan.name}
                description={plan.description}
                price={plan.price}
                yearlyPrice={
                  "yearlyPrice" in plan ? plan.yearlyPrice : undefined
                }
                interval={isYearly ? "yearly" : "monthly"}
                features={[...plan.features]}
                isCurrentPlan={planKey === currentPlan && !trialEndsAt}
                actionLabel={
                  trialEndsAt && planKey === "free"
                    ? "After your trial"
                    : actionLabelForPlan(planKey)
                }
                onSelect={onSelect}
                onManage={
                  planKey === currentPlan && hasActiveSubscription
                    ? handleManageBilling
                    : undefined
                }
              />
            );
          })}
        </div>
      </div>

      {/* Outside the billing section: that only renders for people who already pay. */}
      {billingError && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 p-3"
        >
          <p className="text-sm text-destructive">{billingError}</p>
        </div>
      )}

      {/* Manage Billing Section */}
      {hasActiveSubscription && (
        <div className="rounded-lg bg-card p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-xl font-bold leading-tight text-foreground">
                Billing
              </h3>
              <p className="text-sm text-muted-foreground mt-1">
                Change plans, download invoices, or cancel in the Stripe billing
                portal.
              </p>
            </div>
            <button
              onClick={handleManageBilling}
              disabled={loadingAction !== null}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-primary-foreground bg-primary hover:bg-primary/90 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 dark:focus-visible:ring-offset-background disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loadingAction === "manage" ? (
                <span className="inline-flex shrink-0 animate-spin">
                  <Loader2 className="h-4 w-4" aria-hidden="true" />
                </span>
              ) : (
                <CreditCard className="h-4 w-4" aria-hidden="true" />
              )}
              {loadingAction === "manage" ? "Opening…" : "Manage Billing"}
            </button>
          </div>

          <div className="mt-6">
            <h4 className="text-sm font-semibold text-foreground">
              Recent Invoices
            </h4>
            {invoicesUnavailable ? (
              <p role="status" className="text-sm text-destructive mt-2">
                We could not load your billing history just now. This does not
                mean you have none — please try again shortly.
              </p>
            ) : invoices.length === 0 ? (
              <p className="text-sm text-muted-foreground mt-2">
                No invoices found yet.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {invoices.map((invoice) => (
                  <li
                    key={invoice.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {invoice.number
                          ? `Invoice ${invoice.number}`
                          : "Invoice"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(invoice.createdAt).toLocaleDateString(
                          "en-US",
                          {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          },
                        )}
                        {invoice.periodStart && invoice.periodEnd
                          ? ` • ${new Date(invoice.periodStart).toLocaleDateString("en-US", { month: "short", day: "numeric" })}–${new Date(invoice.periodEnd).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold text-foreground">
                        {formatMoney(
                          invoice.amountPaid || invoice.amountDue,
                          invoice.currency,
                        )}
                      </span>
                      {invoice.status && (
                        <span className="rounded-sm bg-muted px-1.5 py-0.5 tabular text-xs font-medium text-muted-foreground">
                          {invoice.status}
                        </span>
                      )}
                      {invoice.hostedInvoiceUrl && (
                        <a
                          href={invoice.hostedInvoiceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sm font-medium text-primary hover:underline"
                        >
                          View
                        </a>
                      )}
                      {invoice.invoicePdf && (
                        <a
                          href={invoice.invoicePdf}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sm font-medium text-primary hover:underline"
                        >
                          PDF
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Plan Features Summary for Free Users */}
      {currentPlan === "free" && (
        <div className="bg-premium-surface rounded-lg border border-primary/20 p-6">
          <div className="flex items-start gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0">
              <Crown className="h-5 w-5 text-primary" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-xl font-bold leading-tight text-foreground">
                Unlock More with a Paid Plan
              </h3>
              <p className="text-sm text-muted-foreground mt-1 mb-4">
                Get more searches, AI-powered recommendations, and unlimited
                favorites by upgrading your plan.
              </p>
              <ul className="space-y-2" role="list">
                <li className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Check
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  AI-powered natural remedy matching
                </li>
                <li className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Check
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  Unlimited favorites and full search history
                </li>
                <li className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Check
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  Compare remedies side by side
                </li>
                <li className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Check
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  Export your data in CSV or JSON
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
