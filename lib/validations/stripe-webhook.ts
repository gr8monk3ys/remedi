/**
 * Shapes of the Stripe webhook objects the handlers read.
 *
 * The signature proves an event came from Stripe; it says nothing about the
 * object having the fields a handler goes on to use. These schemas check
 * exactly those fields, so a payload without them is refused before any
 * write, instead of failing halfway through one. They are loose: every other
 * field Stripe sends passes through untouched.
 */

import { z } from "zod";

const unixTime = z.number().int().nullish();
const metadata = z.record(z.string(), z.string()).nullish();

/** The fields of a `checkout.session.completed` object the handler uses. */
export const stripeCheckoutSessionSchema = z.looseObject({
  id: z.string(),
  customer: z.string().nullish(),
  subscription: z.string().nullish(),
  metadata,
});

/** The fields of a `customer.subscription.*` object the handlers use. */
export const stripeSubscriptionSchema = z.looseObject({
  id: z.string(),
  status: z.string(),
  metadata,
  items: z.looseObject({
    data: z.array(
      z.looseObject({
        price: z.looseObject({
          id: z.string(),
          recurring: z.looseObject({ interval: z.string() }).nullish(),
        }),
        current_period_start: unixTime,
        current_period_end: unixTime,
      }),
    ),
  }),
  current_period_start: unixTime,
  current_period_end: unixTime,
  cancel_at_period_end: z.boolean().optional(),
  cancel_at: unixTime,
  canceled_at: unixTime,
});
