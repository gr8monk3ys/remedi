/**
 * Checkout API Endpoint
 *
 * Creates Stripe checkout sessions for subscription purchases.
 * Supports optional trial periods for eligible users.
 *
 * POST /api/checkout
 * Body: { priceId: string, withTrial?: boolean }
 * Returns: { url: string } - Stripe checkout URL
 */

import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  createCheckoutSession,
  getOrCreateStripeCustomer,
  isStripeConfigured,
  getPlanByPriceId,
  PRICE_IDS,
} from "@/lib/stripe";
import { withRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { isTrialEligible } from "@/lib/trial";
import { findSubscriptionByUserId } from "@/lib/db";
import { ENTITLING_STATUSES } from "@/lib/subscription-status";
import {
  trackConversionEvent,
  CONVERSION_EVENT_TYPES,
} from "@/lib/analytics/conversion-events";
import { EVENT_SOURCES } from "@/lib/analytics/conversion-event-types";
import { z } from "zod";
import { createLogger } from "@/lib/logger";
import { getBaseUrl } from "@/lib/url";

const logger = createLogger("api-checkout");

// Build map of plan+interval to price IDs
const PLAN_PRICE_MAP: Record<string, string | undefined> = {
  basic_month: PRICE_IDS.basic.monthly,
  basic_year: PRICE_IDS.basic.yearly,
  premium_month: PRICE_IDS.premium.monthly,
  premium_year: PRICE_IDS.premium.yearly,
};

const checkoutSchema = z
  .object({
    // Support both direct priceId (legacy) and plan+interval
    priceId: z.string().optional(),
    plan: z.enum(["basic", "premium"]).optional(),
    interval: z.enum(["month", "year"]).optional(),
    withTrial: z.boolean().optional().default(false),
    // Analytics attribution only. A source we don't know is dropped (and the
    // default used) rather than refusing the checkout or storing junk.
    source: z.enum(EVENT_SOURCES).optional().catch(undefined),
  })
  .refine(
    (data) => data.priceId || (data.plan && data.interval),
    "Either priceId or both plan and interval are required",
  );

export async function POST(request: NextRequest) {
  try {
    // Check rate limit
    const rateLimit = await withRateLimit(request, RATE_LIMITS.checkout);
    // `response` is optional on the return type, so guard it rather than
    // returning `NextResponse | undefined` — a route that returns undefined
    // throws in Next. Matches the idiom the other rate-limited routes use.
    if (!rateLimit.allowed && rateLimit.response) {
      return rateLimit.response;
    }

    // Check if Stripe is configured
    if (!isStripeConfigured()) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "STRIPE_NOT_CONFIGURED",
            message: "Payment system is not configured",
          },
        },
        { status: 503 },
      );
    }

    // Authenticate user
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "UNAUTHORIZED",
            message: "You must be signed in to subscribe",
          },
        },
        { status: 401 },
      );
    }

    // Validate request body. A body that is not JSON is the caller's mistake
    // (400), not a checkout failure (500).
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Request body must be valid JSON",
          },
        },
        { status: 400 },
      );
    }
    const parsed = checkoutSchema.safeParse(body);

    if (!parsed.success) {
      // Zod v4 uses 'issues' instead of 'errors'
      const firstIssue = parsed.error.issues?.[0];
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: firstIssue?.message || "Validation failed",
          },
        },
        { status: 400 },
      );
    }

    const {
      priceId: directPriceId,
      plan,
      interval,
      withTrial,
      source,
    } = parsed.data;

    // Resolve priceId from plan+interval or use direct priceId
    let priceId: string;
    let targetPlan: "basic" | "premium";

    if (plan && interval) {
      // New approach: look up price ID from plan and interval
      const key = `${plan}_${interval}`;
      const resolvedPriceId = PLAN_PRICE_MAP[key];
      if (!resolvedPriceId) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "INVALID_PLAN",
              message: `Price not configured for ${plan} ${interval}ly plan`,
            },
          },
          { status: 400 },
        );
      }
      priceId = resolvedPriceId;
      targetPlan = plan;
    } else if (directPriceId) {
      // Legacy approach: validate direct price ID
      const validPriceIds = new Set(
        Object.values(PLAN_PRICE_MAP).filter(Boolean),
      );
      if (!validPriceIds.has(directPriceId)) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "INVALID_PRICE",
              message: "Invalid price ID",
            },
          },
          { status: 400 },
        );
      }
      priceId = directPriceId;
      const resolvedPlan = getPlanByPriceId(directPriceId);
      targetPlan =
        resolvedPlan === "basic" || resolvedPlan === "premium"
          ? resolvedPlan
          : "basic";
    } else {
      // This shouldn't happen due to Zod validation, but TypeScript needs it
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Either priceId or both plan and interval are required",
          },
        },
        { status: 400 },
      );
    }

    // A paying customer changes plan in the billing portal, which swaps the
    // price on their one subscription. A second checkout would start a second
    // subscription, bill both, and re-link our row to the new one, leaving the
    // old one charging with nothing in the app pointing at it.
    const current = await findSubscriptionByUserId(user.id);
    if (
      current?.stripeSubscriptionId &&
      (ENTITLING_STATUSES as readonly string[]).includes(current.status)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "ALREADY_SUBSCRIBED",
            message:
              "You already have a subscription. Change plans from Manage billing.",
          },
        },
        { status: 409 },
      );
    }

    // Get or create Stripe customer
    const customerId = await getOrCreateStripeCustomer(
      user.id,
      user.email,
      user.name || undefined,
    );

    // Check trial eligibility if trial is requested
    let trialPeriodDays: number | undefined;
    if (withTrial) {
      const eligible = await isTrialEligible(user.id);
      if (eligible) {
        trialPeriodDays = 7; // 7-day trial
      }
    }

    // Get base URL
    const baseUrl = getBaseUrl();

    // Create checkout session
    const checkoutSession = await createCheckoutSession({
      customerId,
      priceId,
      userId: user.id,
      successUrl: `${baseUrl}/billing?success=true&session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${baseUrl}/billing?canceled=true`,
      trialPeriodDays,
    });

    // Track checkout started event
    await trackConversionEvent({
      userId: user.id,
      eventType: CONVERSION_EVENT_TYPES.CHECKOUT_STARTED,
      eventSource: source ?? EVENT_SOURCES.PRICING_PAGE,
      planTarget: targetPlan,
      metadata: {
        priceId,
        withTrial: !!trialPeriodDays,
      },
    });

    return NextResponse.json({
      success: true,
      data: { url: checkoutSession.url },
    });
  } catch (error) {
    logger.error("Error creating checkout session", error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "CHECKOUT_ERROR",
          message: "Failed to create checkout session",
        },
      },
      { status: 500 },
    );
  }
}
