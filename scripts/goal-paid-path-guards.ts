/**
 * Safety rails and pure helpers for scripts/goal-paid-path.ts, which must only
 * ever talk to Stripe test mode and to services on this machine.
 */

export function assertTestStripeKey(key: string | undefined): string {
  if (!key || !/^(sk|rk)_test_/.test(key)) {
    throw new Error(
      "STRIPE_SECRET_KEY is not a test-mode key (expected sk_test_ or rk_test_). Refusing to run against live Stripe.",
    );
  }
  return key;
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function assertLocalUrl(name: string, url: string | undefined): string {
  let host = "";
  try {
    host = new URL(url ?? "").hostname;
  } catch {
    // fall through to the refusal below
  }
  if (!LOCAL_HOSTS.has(host)) {
    throw new Error(
      `${name} must point at a local host (localhost, 127.0.0.1 or [::1]).`,
    );
  }
  return url as string;
}

/**
 * The JSON body of a Stripe event wrapping `object`, as Stripe would deliver
 * it. The webhook route verifies the signature over exactly these bytes.
 */
export function stripeEventPayload(
  id: string,
  type: string,
  object: unknown,
): string {
  return JSON.stringify({
    id,
    object: "event",
    type,
    api_version: "2026-05-27.dahlia",
    created: Math.floor(Date.now() / 1000),
    livemode: false,
    pending_webhooks: 0,
    request: { id: null, idempotency_key: null },
    data: { object },
  });
}

/**
 * How many times the dev server's log shows the app skipping an email of this
 * type because email is not configured (lib/email's sendEmail): the send path
 * was reached and nothing left the machine.
 */
export function countSkippedEmails(log: string, emailType: string): number {
  return log
    .split("\n")
    .filter(
      (line) =>
        line.includes("Email not configured, skipping send") &&
        line.includes(`"emailType":"${emailType}"`),
    ).length;
}
