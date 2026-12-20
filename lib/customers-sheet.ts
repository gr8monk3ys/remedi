/**
 * Customers sheet: one row per first paid subscription, posted to the
 * webhook in CUSTOMERS_SHEET_WEBHOOK_URL. Off while that is unset.
 *
 * A courtesy side effect: it awaits the request (Vercel freezes the function
 * once the response is sent) but never throws, so it cannot change the
 * caller's outcome.
 */

import { createLogger } from "@/lib/logger";

const log = createLogger("customers-sheet");

export async function postCustomerRow(row: {
  date: string;
  name: string;
  email: string;
  plan: string;
  amount: string;
  currency: string;
  stripeCustomerId: string;
}): Promise<void> {
  const url = process.env.CUSTOMERS_SHEET_WEBHOOK_URL;
  if (!url) return;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: process.env.CUSTOMERS_SHEET_TOKEN,
        app: "Remedi",
        ...row,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      log.error("Customers sheet rejected the row", null, {
        status: response.status,
      });
    }
  } catch (error) {
    log.error("Failed to post the customer row", error);
  }
}
