import { describe, it, expect, afterEach } from "vitest";
import { prisma } from "../setup/setup";
import {
  claimWebhookEvent,
  markWebhookEventProcessed,
  markWebhookEventFailed,
} from "@/lib/db/webhook-events";

/**
 * The ledger is what makes the Stripe webhook handle each event id once, so
 * its claim has to hold against real Postgres: concurrent deliveries, and the
 * conditional update that takes a failed or abandoned claim over.
 */
describe("claimWebhookEvent (WebhookEvent ledger)", () => {
  const prefix = `evt_it_${Date.now()}_`;
  let n = 0;
  const newEvent = () => ({
    id: `${prefix}${n++}`,
    type: "checkout.session.completed",
    payload: { hello: "world" },
  });

  afterEach(async () => {
    await prisma.webhookEvent.deleteMany({
      where: { stripeEventId: { startsWith: prefix } },
    });
  });

  it("claims a first delivery, and refuses a repeat while it is in flight", async () => {
    const event = newEvent();

    const first = await claimWebhookEvent(event);
    const second = await claimWebhookEvent(event);

    expect(first).toEqual({
      claimed: true,
      id: expect.any(String),
      attempts: 1,
    });
    expect(second).toEqual({ claimed: false, status: "pending" });
  });

  it("refuses an event that was processed", async () => {
    const event = newEvent();
    const first = await claimWebhookEvent(event);
    if (!first.claimed) throw new Error("expected a claim");
    await markWebhookEventProcessed(first.id);

    expect(await claimWebhookEvent(event)).toEqual({
      claimed: false,
      status: "processed",
    });
  });

  it("lets the next delivery retake an event that failed", async () => {
    const event = newEvent();
    const first = await claimWebhookEvent(event);
    if (!first.claimed) throw new Error("expected a claim");
    await markWebhookEventFailed(first.id, "Stripe API down");

    const retry = await claimWebhookEvent(event);

    expect(retry).toEqual({ claimed: true, id: first.id, attempts: 2 });
    const row = await prisma.webhookEvent.findUniqueOrThrow({
      where: { stripeEventId: event.id },
    });
    expect(row.status).toBe("pending");
    expect(row.lastError).toBeNull();
  });

  it("lets a delivery retake a claim abandoned in pending", async () => {
    const event = newEvent();
    await claimWebhookEvent(event);
    // The process that claimed it died mid-handler ten minutes ago.
    await prisma.$executeRaw`UPDATE "WebhookEvent" SET "updatedAt" = now() - interval '10 minutes' WHERE "stripeEventId" = ${event.id}`;

    const retake = await claimWebhookEvent(event);

    expect(retake).toMatchObject({ claimed: true, attempts: 2 });
    // The retake refreshed updatedAt, so a third delivery waits again.
    expect(await claimWebhookEvent(event)).toEqual({
      claimed: false,
      status: "pending",
    });
  });

  it("gives exactly one of many concurrent deliveries the claim", async () => {
    const event = newEvent();

    const claims = await Promise.all(
      Array.from({ length: 12 }, () => claimWebhookEvent(event)),
    );

    expect(claims.filter((c) => c.claimed)).toHaveLength(1);
  });

  it("gives exactly one of many concurrent retries of a failed event the claim", async () => {
    const event = newEvent();
    const first = await claimWebhookEvent(event);
    if (!first.claimed) throw new Error("expected a claim");
    await markWebhookEventFailed(first.id, "boom");

    const claims = await Promise.all(
      Array.from({ length: 12 }, () => claimWebhookEvent(event)),
    );

    expect(claims.filter((c) => c.claimed)).toHaveLength(1);
  });
});
