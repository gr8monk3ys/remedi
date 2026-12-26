"use client";

/**
 * Pricing Client Component
 *
 * Interactive parts of the pricing page - plan selection, billing interval toggle,
 * trial start, and checkout.
 */

import { apiClient, ApiClientError } from "@/lib/api/client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { YEARLY_DISCOUNT_PERCENT, type PlanType } from "@/lib/stripe-config";
import { getSessionId } from "@/lib/session";
import {
  CONVERSION_EVENT_TYPES,
  EVENT_SOURCES,
} from "@/lib/analytics/conversion-event-types";
import { createLogger } from "@/lib/logger";
import { PricingCards } from "./PricingCards";

const logger = createLogger("pricing");

interface PricingClientProps {
  currentPlan: PlanType;
  hasActiveSubscription: boolean;
  trialEligible: boolean;
  isAuthenticated: boolean;
}

export function PricingClient({
  currentPlan,
  hasActiveSubscription,
  trialEligible,
  isAuthenticated,
}: PricingClientProps) {
  const router = useRouter();
  // Monthly first, for everyone: a yearly default headlined a monthly
  // equivalent while charging the whole year up front.
  const [isYearly, setIsYearly] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);

  const trackConversionEvent = async (payload: {
    eventType: string;
    planTarget?: PlanType;
    metadata?: Record<string, unknown>;
  }) => {
    try {
      await apiClient.post("/api/conversion-events", {
        eventType: payload.eventType,
        eventSource: EVENT_SOURCES.PRICING_PAGE,
        planTarget: payload.planTarget,
        sessionId: getSessionId(),
        metadata: payload.metadata,
      });
    } catch (error) {
      logger.warn("Failed to track conversion event", { error });
    }
  };

  useEffect(() => {
    void trackConversionEvent({
      eventType: CONVERSION_EVENT_TYPES.PRICING_PAGE_VIEWED,
      metadata: { defaultInterval: "month" },
    });
  }, []);

  const handleStartTrial = async () => {
    if (!isAuthenticated) {
      router.push("/sign-up?redirect_url=/pricing");
      return;
    }

    void trackConversionEvent({
      eventType: CONVERSION_EVENT_TYPES.PRICING_PLAN_SELECTED,
      planTarget: "premium",
      metadata: {
        interval: isYearly ? "year" : "month",
        isTrial: true,
      },
    });

    setLoading("trial");
    try {
      await apiClient.post("/api/trial/start");
      router.push("/billing?trial=true");
      router.refresh();
    } catch (error) {
      logger.error("Trial start error", error);
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Failed to start trial. Please try again.",
      );
    } finally {
      setLoading(null);
    }
  };

  /**
   * Downgrading means changing an existing subscription, which Stripe owns.
   * Send the user to the billing portal rather than leaving a dead button.
   */
  const handleDowngrade = async () => {
    if (!isAuthenticated) {
      router.push("/sign-up?redirect_url=/pricing");
      return;
    }

    setLoading("free");
    try {
      const { url } = await apiClient.post<{ url: string }>(
        "/api/billing-portal",
      );
      window.location.href = url;
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Could not open the billing portal. Please try again.",
      );
    } finally {
      setLoading(null);
    }
  };

  const handleCheckout = async (plan: PlanType) => {
    if (!isAuthenticated) {
      router.push("/sign-up?redirect_url=/pricing");
      return;
    }

    if (plan === "free" || plan === currentPlan) return;

    void trackConversionEvent({
      eventType: CONVERSION_EVENT_TYPES.PRICING_PLAN_SELECTED,
      planTarget: plan,
      metadata: {
        interval: isYearly ? "year" : "month",
      },
    });

    setLoading(plan);
    try {
      const { url } = await apiClient.post<{ url: string }>("/api/checkout", {
        plan,
        interval: isYearly ? "year" : "month",
      });
      window.location.href = url;
    } catch (error) {
      logger.error("Checkout error", error);
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Failed to start checkout. Please try again.",
      );
    } finally {
      setLoading(null);
    }
  };

  return (
    <div id="pricing">
      {/* Billing Interval Toggle */}
      <div className="mb-6 flex">
        <div
          role="group"
          aria-label="Billing interval"
          className="inline-flex items-center rounded-lg border-2 border-foreground bg-card p-1"
        >
          <button
            type="button"
            onClick={() => {
              setIsYearly(false);
              void trackConversionEvent({
                eventType: CONVERSION_EVENT_TYPES.PRICING_INTERVAL_TOGGLED,
                metadata: {
                  interval: "month",
                },
              });
            }}
            aria-pressed={!isYearly}
            className={`rounded-sm px-4 py-2 text-base font-bold transition-colors ${
              !isYearly
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => {
              setIsYearly(true);
              void trackConversionEvent({
                eventType: CONVERSION_EVENT_TYPES.PRICING_INTERVAL_TOGGLED,
                metadata: {
                  interval: "year",
                },
              });
            }}
            aria-pressed={isYearly}
            className={`flex items-center gap-2 rounded-sm px-4 py-2 text-base font-bold transition-colors ${
              isYearly
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Yearly
            <span className="tabular text-sm font-semibold">
              Save {YEARLY_DISCOUNT_PERCENT}%
            </span>
          </button>
        </div>
      </div>

      <PricingCards
        currentPlan={currentPlan}
        isYearly={isYearly}
        loading={loading}
        trialEligible={trialEligible}
        onCheckout={handleCheckout}
        onStartTrial={handleStartTrial}
        onDowngrade={handleDowngrade}
        onCreateAccount={
          isAuthenticated
            ? undefined
            : () => router.push("/sign-up?redirect_url=/dashboard")
        }
      />

      <p className="mt-6 max-w-[68ch] text-base">
        Paid plans renew automatically each month or year, at the price shown,
        until you cancel. Cancel any time from Billing, under Manage
        Subscription; you keep your plan to the end of the period you paid for.
        Not happy within 14 days of your first payment? We refund it.{" "}
        <Link
          href="/legal/terms#billing"
          className="font-bold text-primary underline underline-offset-4"
        >
          Billing and refunds
        </Link>
      </p>

      {/* Manage subscription link */}
      {hasActiveSubscription && (
        <div className="mt-6">
          <a
            href="/billing"
            className="font-bold text-primary underline underline-offset-4"
          >
            Manage your subscription
          </a>
        </div>
      )}

      {/* Not signed in message */}
      {!isAuthenticated && (
        <div className="mt-6">
          <span>Already have an account? </span>
          <Link
            href="/sign-in?redirect_url=/pricing"
            className="font-bold text-primary underline underline-offset-4"
          >
            Sign in to manage your subscription
          </Link>
        </div>
      )}
    </div>
  );
}
