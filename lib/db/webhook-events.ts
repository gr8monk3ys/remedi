/**
 * Webhook Delivery Database Operations
 *
 * Records inbound webhook events in an at-least-once delivery log (the DLQ)
 * and tracks per-provider last-seen status for health checks.
 *
 * IMPORTANT: This module is server-only and cannot be imported in client components.
 */

import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./client";

/**
 * How long a delivery may hold a claim before another delivery of the same
 * event may take it over. Long enough that a slow handler is not run twice,
 * short enough that a crashed one does not block Stripe's retries for long.
 */
const CLAIM_TIMEOUT_MS = 5 * 60 * 1000;

type WebhookClaim =
  | { claimed: true; id: string; attempts: number }
  | { claimed: false; status: string };

/**
 * Claim a webhook event for processing, keyed by the provider's event ID.
 *
 * Exactly one delivery of an event gets `claimed: true`, also when several
 * arrive at once: the row is inserted first (`ON CONFLICT DO NOTHING`), and a
 * repeat only takes it over with a conditional update, which Postgres applies
 * to one of any concurrent callers. A repeat takes it over when the earlier
 * attempt failed, or when it has sat in `pending` past CLAIM_TIMEOUT_MS
 * (the process died mid-handler). Otherwise the answer says why not:
 * `processed` (already done: do nothing) or `pending` (in flight elsewhere).
 */
export async function claimWebhookEvent(event: {
  id: string;
  type: string;
  payload: unknown;
}): Promise<WebhookClaim> {
  const inserted = await prisma.webhookEvent.createMany({
    data: [
      {
        stripeEventId: event.id,
        type: event.type,
        payload: event.payload as Prisma.InputJsonValue,
        status: "pending",
        attempts: 1,
      },
    ],
    skipDuplicates: true,
  });

  let claimed = inserted.count === 1;
  if (!claimed) {
    const retaken = await prisma.webhookEvent.updateMany({
      where: {
        stripeEventId: event.id,
        OR: [
          { status: "failed" },
          {
            status: "pending",
            updatedAt: { lt: new Date(Date.now() - CLAIM_TIMEOUT_MS) },
          },
        ],
      },
      data: { status: "pending", attempts: { increment: 1 }, lastError: null },
    });
    claimed = retaken.count === 1;
  }

  const row = await prisma.webhookEvent.findUniqueOrThrow({
    where: { stripeEventId: event.id },
    select: { id: true, attempts: true, status: true },
  });

  return claimed
    ? { claimed: true, id: row.id, attempts: row.attempts }
    : { claimed: false, status: row.status };
}

/** Mark a recorded webhook event as successfully processed. */
export async function markWebhookEventProcessed(id: string) {
  return prisma.webhookEvent.update({
    where: { id },
    data: { status: "processed", processedAt: new Date() },
  });
}

/** Mark a recorded webhook event as failed, storing the handler's error. */
export async function markWebhookEventFailed(id: string, lastError: string) {
  return prisma.webhookEvent.update({
    where: { id },
    data: { status: "failed", lastError },
  });
}

/**
 * Record the last time a webhook from `provider` was received, for the
 * lightweight webhook health check.
 */
export async function recordWebhookReceived(
  provider: string,
  eventType: string,
  eventId: string,
) {
  return prisma.webhookStatus.upsert({
    where: { provider },
    create: {
      provider,
      lastReceivedAt: new Date(),
      lastEventType: eventType,
      lastEventId: eventId,
    },
    update: {
      lastReceivedAt: new Date(),
      lastEventType: eventType,
      lastEventId: eventId,
    },
  });
}
