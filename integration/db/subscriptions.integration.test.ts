import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { prisma, createTestUser } from "../setup/setup";
import {
  revokeSubscriptionAccess,
  upsertSubscriptionForCheckout,
  downgradeSubscriptionToFree,
} from "@/lib/db/subscriptions";

/**
 * A full refund or lost dispute records the revoked period on the row. The
 * mark has to survive in Postgres exactly as written (the webhook compares it
 * to Stripe's period end to the millisecond), and belongs to one subscription:
 * a new checkout or a downgrade clears it.
 */
describe("Subscription access revocation (DB)", () => {
  let userId: string;
  const periodEnd = new Date("2027-01-31T12:00:00.000Z");

  const checkout = (stripeSubscriptionId: string) =>
    upsertSubscriptionForCheckout(userId, {
      stripeSubscriptionId,
      customerId: "cus_it",
      priceId: "price_basic_monthly",
      plan: "basic",
      status: "active",
      interval: "month",
      currentPeriodStart: new Date("2027-01-01T12:00:00.000Z"),
      currentPeriodEnd: periodEnd,
    });

  beforeEach(async () => {
    userId = (await createTestUser()).id;
  });

  afterEach(async () => {
    await prisma.subscription.deleteMany({ where: { userId } });
    await prisma.user.deleteMany({ where: { id: userId } });
  });

  it("ends access and records the period, leaving the row linked", async () => {
    const row = await checkout(`sub_it_${userId}`);

    await revokeSubscriptionAccess(row.id, periodEnd);

    const after = await prisma.subscription.findUniqueOrThrow({
      where: { id: row.id },
    });
    expect(after.status).toBe("expired");
    expect(after.plan).toBe("basic");
    expect(after.stripeSubscriptionId).toBe(`sub_it_${userId}`);
    expect(after.accessRevokedForPeriodEnd?.getTime()).toBe(
      periodEnd.getTime(),
    );
  });

  it("a new checkout clears the mark of the subscription it replaces", async () => {
    const row = await checkout(`sub_it_old_${userId}`);
    await revokeSubscriptionAccess(row.id, periodEnd);

    const replaced = await checkout(`sub_it_new_${userId}`);

    expect(replaced.status).toBe("active");
    expect(replaced.accessRevokedForPeriodEnd).toBeNull();
  });

  it("a downgrade clears the mark", async () => {
    const row = await checkout(`sub_it_${userId}`);
    await revokeSubscriptionAccess(row.id, periodEnd);

    const freed = await downgradeSubscriptionToFree(row.id);

    expect(freed.accessRevokedForPeriodEnd).toBeNull();
  });
});
