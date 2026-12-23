#!/usr/bin/env bun
/**
 * Goal path: "a stranger can pay, and losing the payment loses the plan."
 *
 * Drives a local dev server against a throwaway database, in Stripe TEST mode:
 * sign up -> checkout -> pay -> refund -> cancel -> declined card, each step
 * asserted in the database and through the app's own /api/plan. Normally run
 * by scripts/goal-paid-path.sh, which provisions all of that.
 *
 *   bun scripts/goal-paid-path.ts --price   # prints the Basic monthly test price id
 *   bun scripts/goal-paid-path.ts           # runs the path
 *
 * Sign-up is the production one: a signed Clerk `user.created` webhook creates
 * the user row. The dev server runs with E2E_LOCAL_AUTH, whose local session
 * resolves to the first user in the database, which in a fresh one is ours.
 *
 * Hosted Checkout needs a browser, so "pay" creates the subscription Checkout
 * would create and replays the webhook Stripe would send, signed, built from
 * the real test-mode objects: the route reads Stripe's live state, so they
 * must exist. Every Stripe object made here is removed at the end.
 *
 * Env: STRIPE_SECRET_KEY (sk_test_ only), STRIPE_WEBHOOK_SECRET,
 * CLERK_WEBHOOK_SECRET and STRIPE_BASIC_MONTHLY_PRICE_ID (the values the dev
 * server runs with), DATABASE_URL and GOAL_BASE_URL (local only),
 * GOAL_DEV_LOG (the dev server's log file), GOAL_SHEET_PORT (a free local port
 * the dev server's CUSTOMERS_SHEET_WEBHOOK_URL points at).
 */
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import Stripe from "stripe";
import { Webhook } from "svix";
import {
  assertLocalUrl,
  assertTestStripeKey,
  countSkippedEmails,
  stripeEventPayload,
} from "./goal-paid-path-guards";
import { ENTITLING_STATUSES } from "../lib/subscription-status";

const PRICE_LOOKUP_KEY = "remedi_basic_monthly";
const BASIC_MONTHLY_CENTS = 999;

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`ASSERTION FAILED: ${message}`);
}

let stepNo = -1;
function step(message: string) {
  stepNo += 1;
  console.log(`\n[${stepNo}] ${message}`);
}
const ok = (message: string) => console.log(`    ok  ${message}`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const idOf = (ref: string | { id: string } | null | undefined) =>
  typeof ref === "string" ? ref : (ref?.id ?? null);

/** The existing test price for Basic monthly. Never creates one. */
async function basicMonthlyPrice(stripe: Stripe): Promise<string> {
  const [price] = (
    await stripe.prices.list({ lookup_keys: [PRICE_LOOKUP_KEY], limit: 1 })
  ).data;
  check(price, `no test-mode price with lookup key ${PRICE_LOOKUP_KEY}`);
  check(price.livemode === false, "the price is test mode");
  check(
    price.unit_amount === BASIC_MONTHLY_CENTS &&
      price.recurring?.interval === "month",
    `${PRICE_LOOKUP_KEY} is $9.99 a month (got ${price.unit_amount} per ${price.recurring?.interval})`,
  );
  return price.id;
}

/** A local stand-in for the Customers sheet, so its row can be seen. */
async function startSheetSink(port: number) {
  const rows: Array<Record<string, string>> = [];
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk: Buffer) => (body += chunk.toString()));
    req.on("end", () => {
      rows.push(JSON.parse(body) as Record<string, string>);
      res.writeHead(200).end("ok");
    });
  });
  await new Promise<void>((resolve) =>
    server.listen(port, "127.0.0.1", resolve),
  );
  return { rows, close: () => server.close() };
}

async function run(stripe: Stripe, db: PrismaClient) {
  const baseUrl = assertLocalUrl("GOAL_BASE_URL", required("GOAL_BASE_URL"));
  const stripeWebhookSecret = required("STRIPE_WEBHOOK_SECRET");
  const clerkWebhookSecret = required("CLERK_WEBHOOK_SECRET");
  const priceId = required("STRIPE_BASIC_MONTHLY_PRICE_ID");
  const devLogPath = required("GOAL_DEV_LOG");
  const sheet = await startSheetSink(Number(required("GOAL_SHEET_PORT")));

  const runId = Date.now().toString(36);
  const email = `goal-path-${runId}@example.com`;
  const csrf = `goalpath${runId}`;
  const cookie = `e2e_auth=goal-path; csrf_token=${csrf}`;
  let eventNo = 0;
  let userId = "";

  const customerIds = new Set<string>();
  const subscriptionIds = new Set<string>();
  const sessionIds = new Set<string>();

  const devLog = () => readFileSync(devLogPath, "utf8");
  async function waitForSkippedEmails(emailType: string, count: number) {
    for (let i = 0; i < 50; i += 1) {
      if (countSkippedEmails(devLog(), emailType) >= count) return;
      await sleep(100);
    }
  }

  async function appPlan(): Promise<string> {
    const res = await fetch(`${baseUrl}/api/plan`, { headers: { cookie } });
    check(res.ok, `GET /api/plan returned ${res.status}`);
    return ((await res.json()) as { data: { plan: string } }).data.plan;
  }

  async function checkout(): Promise<Stripe.Checkout.Session> {
    const res = await fetch(`${baseUrl}/api/checkout`, {
      method: "POST",
      headers: {
        cookie,
        "x-csrf-token": csrf,
        "content-type": "application/json",
      },
      body: JSON.stringify({ plan: "basic", interval: "month" }),
    });
    const body = (await res.json()) as {
      data?: { url?: string };
      error?: { message?: string };
    };
    check(res.ok, `checkout returned ${res.status}: ${body.error?.message}`);
    check(
      body.data?.url?.startsWith("https://checkout.stripe.com/"),
      `checkout returned a Stripe Checkout URL (got ${body.data?.url})`,
    );
    const row = await db.subscription.findUnique({ where: { userId } });
    check(row?.customerId, "checkout stored a Stripe customer id");
    customerIds.add(row.customerId);
    const [session] = (
      await stripe.checkout.sessions.list({
        customer: row.customerId,
        limit: 1,
      })
    ).data;
    check(session, "Stripe has the checkout session");
    sessionIds.add(session.id);
    check(session.url === body.data?.url, "it is the session the app returned");
    check(session.livemode === false, "the session is test mode");
    check(session.mode === "subscription", "the session is a subscription");
    check(session.metadata?.userId === userId, "the session names our user");
    const [line] = (await stripe.checkout.sessions.listLineItems(session.id))
      .data;
    check(line?.price?.id === priceId, "the session sells Basic monthly");
    return session;
  }

  async function replay(type: string, object: unknown) {
    eventNo += 1;
    const payload = stripeEventPayload(
      `evt_goalpath_${runId}_${eventNo}`,
      type,
      object,
    );
    const signature = await stripe.webhooks.generateTestHeaderStringAsync({
      payload,
      secret: stripeWebhookSecret,
    });
    const res = await fetch(`${baseUrl}/api/webhooks/stripe`, {
      method: "POST",
      headers: { "stripe-signature": signature, "content-type": "text/plain" },
      body: payload,
    });
    check(res.ok, `signed ${type} returned ${res.status}: ${await res.text()}`);
    const ledger = await db.webhookEvent.findUnique({
      where: { stripeEventId: `evt_goalpath_${runId}_${eventNo}` },
    });
    check(
      ledger?.status === "processed",
      `${type} was processed (ledger says ${ledger?.status}: ${ledger?.lastError ?? ""})`,
    );
    ok(`signed ${type} accepted and processed`);
  }

  /** The payment intent of an invoice's (first) payment. */
  async function paymentIntentOf(invoiceId: string) {
    const [payment] = (
      await stripe.invoicePayments.list({ invoice: invoiceId, limit: 1 })
    ).data;
    const paymentIntentId = idOf(payment?.payment?.payment_intent);
    check(paymentIntentId, `invoice ${invoiceId} has a payment intent`);
    return stripe.paymentIntents.retrieve(paymentIntentId);
  }

  try {
    step("Webhook refuses a forged signature");
    const forged = await fetch(`${baseUrl}/api/webhooks/stripe`, {
      method: "POST",
      headers: { "stripe-signature": "t=1,v1=forged" },
      body: stripeEventPayload("evt_forged", "checkout.session.completed", {}),
    });
    check(forged.status === 400, `forged signature got ${forged.status}`);
    ok("forged signature rejected with 400");

    step("Sign up: a fresh free user (signed Clerk user.created webhook)");
    check((await db.user.count()) === 0, "the database starts with no users");
    const clerkEvent = JSON.stringify({
      object: "event",
      type: "user.created",
      data: {
        id: `user_goalpath_${runId}`,
        email_addresses: [{ id: `idn_${runId}`, email_address: email }],
        first_name: "Goal",
        last_name: "Path",
        image_url: null,
      },
    });
    const msgId = `msg_goalpath_${runId}`;
    const sentAt = new Date();
    const signUp = await fetch(`${baseUrl}/api/webhooks/clerk`, {
      method: "POST",
      headers: {
        "svix-id": msgId,
        "svix-timestamp": String(Math.floor(sentAt.getTime() / 1000)),
        "svix-signature": new Webhook(clerkWebhookSecret).sign(
          msgId,
          sentAt,
          clerkEvent,
        ),
        "content-type": "application/json",
      },
      body: clerkEvent,
    });
    check(signUp.ok, `Clerk webhook returned ${signUp.status}`);
    const user = await db.user.findUnique({ where: { email } });
    check(user, "the user row exists");
    check(user.clerkId === `user_goalpath_${runId}`, "it is linked to Clerk");
    check((await db.user.count()) === 1, "it is the only user");
    userId = user.id;
    check(
      !(await db.subscription.findUnique({ where: { userId } })),
      "no subscription row yet",
    );
    check((await appPlan()) === "free", "the app says the plan is free");
    await waitForSkippedEmails("welcome", 1);
    check(
      countSkippedEmails(devLog(), "welcome") === 1,
      "the welcome email was built and skipped: the server has no email configured",
    );
    ok(`user ${userId} signed up, plan free`);

    step("Checkout: POST /api/checkout { plan: basic, interval: month }");
    const session = await checkout();
    const customerId = idOf(session.customer);
    check(customerId, "the session has a customer");
    const before = await db.subscription.findUniqueOrThrow({
      where: { userId },
    });
    check(
      before.plan === "free" && !before.stripeSubscriptionId,
      "still free until paid",
    );
    ok(`test session ${session.id} for customer ${customerId}`);

    step("Pay: Basic monthly paid with pm_card_visa (no trial)");
    const visa = await stripe.paymentMethods.attach("pm_card_visa", {
      customer: customerId,
    });
    await stripe.customers.update(customerId, {
      invoice_settings: { default_payment_method: visa.id },
    });
    const paid = await stripe.subscriptions.create({
      customer: customerId,
      items: [{ price: priceId }],
      metadata: { userId },
    });
    subscriptionIds.add(paid.id);
    check(paid.status === "active", `subscription is active (${paid.status})`);
    check(!paid.trial_start, "no trial");
    await replay("checkout.session.completed", {
      ...session,
      status: "complete",
      payment_status: "paid",
      subscription: paid.id,
    });
    const active = await db.subscription.findUniqueOrThrow({
      where: { userId },
    });
    check(active.plan === "basic", `plan is basic (${active.plan})`);
    check(active.status === "active", `status is active (${active.status})`);
    check(active.stripeSubscriptionId === paid.id, "subscription id stored");
    check(active.priceId === priceId, "price id stored");
    check(active.currentPeriodEnd, "current period end stored");
    check((await appPlan()) === "basic", "the app says the plan is basic");
    ok(`basic until ${active.currentPeriodEnd.toISOString()}`);
    check(sheet.rows.length === 1, "one Customers sheet row (first payment)");
    const [sheetRow] = sheet.rows;
    check(
      sheetRow?.email === email &&
        sheetRow.plan === "Basic" &&
        sheetRow.amount === "9.99" &&
        sheetRow.stripeCustomerId === customerId,
      `the sheet row is this customer's $9.99 Basic (${JSON.stringify(sheetRow)})`,
    );
    ok("first-paid-subscription path reached (founder note + sheet row)");
    await waitForSkippedEmails("subscription_confirmed", 1);
    check(
      countSkippedEmails(devLog(), "subscription_confirmed") === 1,
      "the confirmation email was built once and skipped (email unset)",
    );
    check((await db.emailLog.count()) === 0, "no email was sent or attempted");
    ok("confirmation email reached, nothing sent");

    step("Refund: the paid charge is fully refunded");
    const invoiceId = idOf(paid.latest_invoice);
    check(invoiceId, "the subscription has an invoice");
    const paidIntent = await paymentIntentOf(invoiceId);
    const chargeId = idOf(paidIntent.latest_charge);
    check(chargeId, "the payment has a charge");
    await stripe.refunds.create({ charge: chargeId });
    const refunded = await stripe.charges.retrieve(chargeId);
    check(refunded.refunded, "Stripe shows the charge refunded");
    await replay("charge.refunded", refunded);
    const revoked = await db.subscription.findUniqueOrThrow({
      where: { userId },
    });
    check(
      revoked.status === "expired",
      `status is expired (${revoked.status})`,
    );
    check(
      revoked.accessRevokedForPeriodEnd?.getTime() ===
        active.currentPeriodEnd.getTime(),
      "the refunded period is marked revoked",
    );
    check(revoked.stripeSubscriptionId === paid.id, "still linked to Stripe");
    check((await appPlan()) === "free", "the app says the plan is free");
    // Stripe still has the subscription active; a later update must not hand
    // the refunded period back.
    await replay(
      "customer.subscription.updated",
      await stripe.subscriptions.retrieve(paid.id),
    );
    const stillRevoked = await db.subscription.findUniqueOrThrow({
      where: { userId },
    });
    check(
      stillRevoked.status === "expired",
      "an update for the refunded period does not restore access",
    );
    check((await appPlan()) === "free", "the app still says free");
    ok("paid access ended for the refunded period");

    step("Cancel: the subscription is cancelled in Stripe");
    const cancelled = await stripe.subscriptions.cancel(paid.id);
    check(cancelled.status === "canceled", "Stripe shows it canceled");
    await replay("customer.subscription.deleted", cancelled);
    const free = await db.subscription.findUniqueOrThrow({ where: { userId } });
    check(free.plan === "free", `plan is free (${free.plan})`);
    check(free.status === "cancelled", `status is cancelled (${free.status})`);
    check(!free.stripeSubscriptionId, "unlinked from the ended subscription");
    check((await appPlan()) === "free", "the app says the plan is free");
    await waitForSkippedEmails("subscription_cancelled", 1);
    check(
      countSkippedEmails(devLog(), "subscription_cancelled") === 1,
      "the cancellation email was built and skipped (email unset)",
    );
    ok("back on free");

    step("Failed card: a first payment with pm_card_chargeDeclined");
    const retry = await checkout();
    check(idOf(retry.customer) === customerId, "the same customer is reused");
    const unpaid = await stripe.subscriptions.create({
      customer: customerId,
      items: [{ price: priceId }],
      metadata: { userId },
      payment_behavior: "default_incomplete",
    });
    subscriptionIds.add(unpaid.id);
    const unpaidInvoiceId = idOf(unpaid.latest_invoice);
    check(unpaidInvoiceId, "the new subscription has an invoice");
    const intent = await paymentIntentOf(unpaidInvoiceId);
    let declineCode = "";
    try {
      await stripe.paymentIntents.confirm(intent.id, {
        payment_method: "pm_card_chargeDeclined",
      });
    } catch (error) {
      declineCode = (error as { code?: string }).code ?? String(error);
    }
    check(declineCode === "card_declined", `card declined (${declineCode})`);
    const declined = await stripe.subscriptions.retrieve(unpaid.id);
    check(
      declined.status === "incomplete",
      `subscription is incomplete (${declined.status})`,
    );
    await replay("customer.subscription.created", declined);
    // Checkout does not complete on a declined card; replaying it anyway is
    // the worst case, and must still grant nothing.
    await replay("checkout.session.completed", {
      ...retry,
      status: "complete",
      payment_status: "unpaid",
      subscription: unpaid.id,
    });
    await replay(
      "invoice.payment_failed",
      await stripe.invoices.retrieve(unpaidInvoiceId),
    );
    const refused = await db.subscription.findUniqueOrThrow({
      where: { userId },
    });
    check(
      !(ENTITLING_STATUSES as readonly string[]).includes(refused.status),
      `status grants nothing (${refused.status})`,
    );
    check((await appPlan()) === "free", "the app says the plan is free");
    check(sheet.rows.length === 1, "no second Customers sheet row");
    check(
      countSkippedEmails(devLog(), "subscription_confirmed") === 1,
      "no confirmation email for the declined payment",
    );
    ok(`declined card grants no paid access (status ${refused.status})`);

    console.log(
      "\nGOAL PATH PASSED: sign-up, checkout, payment, refund, cancel and a declined card all behave.",
    );
  } finally {
    sheet.close();
    await cleanUp(stripe, { sessionIds, subscriptionIds, customerIds });
  }
}

/** Remove every Stripe test object this run made. Refunds cannot be removed. */
async function cleanUp(
  stripe: Stripe,
  made: {
    sessionIds: Set<string>;
    subscriptionIds: Set<string>;
    customerIds: Set<string>;
  },
) {
  const attempt = async (what: string, work: () => Promise<unknown>) => {
    try {
      await work();
      console.log(`(cleaned up ${what})`);
    } catch (error) {
      process.exitCode = 1;
      console.error(
        `CLEANUP FAILED for ${what}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  };
  console.log("");
  for (const id of made.sessionIds) {
    await attempt(`checkout session ${id}`, async () => {
      const session = await stripe.checkout.sessions.retrieve(id);
      if (session.status === "open") await stripe.checkout.sessions.expire(id);
    });
  }
  for (const id of made.subscriptionIds) {
    await attempt(`subscription ${id}`, async () => {
      const sub = await stripe.subscriptions.retrieve(id);
      if (!["canceled", "incomplete_expired"].includes(sub.status)) {
        await stripe.subscriptions.cancel(id);
      }
    });
  }
  for (const id of made.customerIds) {
    await attempt(`customer ${id}`, () => stripe.customers.del(id));
  }
}

async function main() {
  const stripe = new Stripe(
    assertTestStripeKey(process.env.STRIPE_SECRET_KEY),
    {
      apiVersion: "2026-05-27.dahlia",
    },
  );
  if (process.argv.includes("--price")) {
    console.log(await basicMonthlyPrice(stripe));
    return;
  }
  const databaseUrl = assertLocalUrl("DATABASE_URL", process.env.DATABASE_URL);
  const db = new PrismaClient({
    adapter: new PrismaPg(new Pool({ connectionString: databaseUrl })),
  });
  try {
    await run(stripe, db);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(
    `\nGOAL PATH FAILED: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
});
