import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  assertLocalUrl,
  assertTestStripeKey,
  countSkippedEmails,
  stripeEventPayload,
} from "../../scripts/goal-paid-path-guards";

describe("assertTestStripeKey", () => {
  it.each(["sk_test_abc123", "rk_test_abc123"])(
    "accepts the test-mode key %s",
    (key) => {
      expect(assertTestStripeKey(key)).toBe(key);
    },
  );

  it.each([
    undefined,
    "",
    "sk_live_abc123",
    "rk_live_abc123",
    "pk_test_abc123",
    "abc sk_test_",
  ])("refuses %s", (key) => {
    expect(() => assertTestStripeKey(key)).toThrow(/test-mode/);
  });

  it("never echoes the refused key in its error", () => {
    for (const prefix of ["sk_live_", "rk_live_", "whsec_", ""]) {
      const key = `${prefix}${Math.random().toString(36).slice(2)}SECRETPART`;
      let message = "";
      try {
        assertTestStripeKey(key);
      } catch (error) {
        message = String(error);
      }
      expect(message).toMatch(/test-mode/);
      expect(message).not.toContain("SECRETPART");
    }
  });
});

describe("assertLocalUrl", () => {
  it.each([
    "postgresql://remedi:pw@127.0.0.1:55432/remedi?schema=public",
    "postgresql://remedi:pw@localhost/remedi",
    "http://localhost:3000",
    "http://[::1]:3000",
  ])("accepts %s", (url) => {
    expect(assertLocalUrl("DATABASE_URL", url)).toBe(url);
  });

  it.each([
    undefined,
    "postgresql://u:p@ep-cool-name.us-east-2.aws.neon.tech/remedi",
    "https://remedi.lscaturchio.xyz",
    "http://localhost.example.com:3000",
    "not a url",
  ])("refuses %s", (url) => {
    expect(() => assertLocalUrl("DATABASE_URL", url)).toThrow(
      /DATABASE_URL must point at a local/,
    );
  });
});

describe("stripeEventPayload", () => {
  it("wraps the object as a test-mode Stripe event", () => {
    const event = JSON.parse(
      stripeEventPayload("evt_1", "charge.refunded", { id: "ch_1" }),
    );
    expect(event).toMatchObject({
      id: "evt_1",
      object: "event",
      type: "charge.refunded",
      livemode: false,
      data: { object: { id: "ch_1" } },
    });
    expect(Number.isInteger(event.created)).toBe(true);
  });
});

describe("countSkippedEmails", () => {
  const skipped = (type: string) =>
    `[2026-12-22T00:00:00.000Z] [WARN] [email] Email not configured, skipping send {"emailType":"${type}","to":"a@example.com"}`;

  it("counts only skips of the given email type", () => {
    const log = [
      skipped("welcome"),
      "[...] [INFO] [stripe-webhook] Subscription created {}",
      skipped("subscription_confirmed"),
      skipped("subscription_confirmed_extra"),
    ].join("\n");
    expect(countSkippedEmails(log, "subscription_confirmed")).toBe(1);
    expect(countSkippedEmails(log, "welcome")).toBe(1);
    expect(countSkippedEmails(log, "subscription_cancelled")).toBe(0);
  });

  it("does not count an email that was actually sent", () => {
    const log = `[...] [INFO] [email] Sending email {"emailType":"welcome","to":"a@example.com"}`;
    expect(countSkippedEmails(log, "welcome")).toBe(0);
  });
});

describe("scripts/goal-paid-path.sh", () => {
  const script = resolve(__dirname, "../../scripts/goal-paid-path.sh");
  // PATH without docker or bun, so a run that got past the key check would
  // fail differently; it must stop at the check itself.
  const run = (key?: string) =>
    spawnSync("bash", [script], {
      encoding: "utf8",
      env: {
        NODE_ENV: "test",
        PATH: "/usr/bin:/bin",
        ...(key === undefined ? {} : { STRIPE_SECRET_KEY: key }),
      },
    });

  it.each([undefined, "", "sk_live_x", "pk_test_x"])(
    "refuses %s before doing anything",
    (key) => {
      const result = run(key);
      expect(result.status).toBe(1);
      expect(result.stderr).toMatch(/not a test-mode key/);
      expect(result.stdout).toBe("");
    },
  );
});
