/**
 * Property tests for the subscription reconciliation cron.
 *
 * The job repairs our cached subscription rows from Stripe. Against an
 * in-memory table and a generated Stripe, for any mix of rows:
 *
 * - a dry run writes nothing, and reports what a real run would correct;
 * - a real run leaves every row it could read from Stripe on the status the
 *   shared mapper gives for Stripe's status, and touches nothing else: not
 *   rows outside the query, not rows Stripe could not be read for;
 * - a second run corrects nothing, and does not keep re-reading rows Stripe
 *   says are paid up, whichever place Stripe reports the period end in.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import fc from "fast-check";
import { subscriptionStatusFor } from "@/lib/subscription-status";

type Row = {
  id: string;
  userId: string;
  plan: string;
  status: string;
  stripeSubscriptionId: string | null;
  currentPeriodEnd: Date | null;
};

type Live = { status: string; periodEnd: number; onItem: boolean } | "down";

const table = new Map<string, Row>();
const stripeState = new Map<string, Live>();
const retrieved: string[] = [];
let updates = 0;

type Where = {
  status: { in: string[] };
  stripeSubscriptionId: { not: null };
  currentPeriodEnd: { lt: Date };
};

vi.mock("@/lib/db", () => ({
  prisma: {
    subscription: {
      findMany: async ({ where, take }: { where: Where; take: number }) =>
        [...table.values()]
          .filter(
            (r) =>
              where.status.in.includes(r.status) &&
              r.stripeSubscriptionId !== null &&
              r.currentPeriodEnd !== null &&
              r.currentPeriodEnd < where.currentPeriodEnd.lt,
          )
          .sort(
            (a, b) =>
              a.currentPeriodEnd!.getTime() - b.currentPeriodEnd!.getTime(),
          )
          .slice(0, take)
          .map((r) => ({ ...r })),
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<Row>;
      }) => {
        updates++;
        const row = table.get(where.id);
        if (!row) throw new Error("Record to update not found");
        Object.assign(row, data);
        return { ...row };
      },
    },
    webhookEvent: { count: async () => 0 },
  },
}));

vi.mock("@/lib/stripe", () => ({
  getStripe: () => ({
    subscriptions: {
      retrieve: async (id: string) => {
        retrieved.push(id);
        const live = stripeState.get(id);
        if (!live || live === "down") throw new Error("stripe unavailable");
        // Older API versions put the period on the subscription; since
        // 2025-03-31 it is on the item. Stripe answers in one shape or the
        // other, never both.
        return live.onItem
          ? {
              status: live.status,
              items: { data: [{ current_period_end: live.periodEnd }] },
            }
          : { status: live.status, current_period_end: live.periodEnd };
      },
    },
  }),
}));

vi.mock("@/lib/logger", () => ({
  createLogger: () => ({
    info: () => {},
    warn: () => {},
    error: () => {},
    debug: () => {},
  }),
}));

const STRIPE_STATUSES = [
  "active",
  "canceled",
  "incomplete",
  "incomplete_expired",
  "past_due",
  "paused",
  "trialing",
  "unpaid",
] as const;
const OUR_STATUSES = [
  "active",
  "trialing",
  "cancelled",
  "suspended",
  "expired",
];
const ENTITLING = ["active", "trialing"];
const GRACE_MS = 2 * 86_400_000;

// A fixed "now" for generation, rounded to the second as Stripe's are. Dates
// sit an hour off whole days so none lands on the grace cutoff, where the
// few milliseconds between generating and running would decide the result.
const NOW_S = Math.floor(Date.now() / 1000);
const aDate = fc
  .integer({ min: -400, max: 400 })
  .map((days) => NOW_S + days * 86_400 + 3_600);

const aRow = fc.record({
  plan: fc.constantFrom("free", "basic", "premium"),
  status: fc.constantFrom(...OUR_STATUSES),
  linked: fc.boolean(),
  currentPeriodEnd: fc.option(
    aDate.map((s) => new Date(s * 1000)),
    { nil: null },
  ),
});

const aLive: fc.Arbitrary<Live> = fc.oneof(
  { weight: 1, arbitrary: fc.constant("down" as const) },
  {
    weight: 6,
    arbitrary: fc.record({
      status: fc.constantFrom(...STRIPE_STATUSES),
      periodEnd: aDate,
      onItem: fc.boolean(),
    }),
  },
);

const aWorld = fc.array(fc.tuple(aRow, aLive), { maxLength: 8 }).map((pairs) =>
  pairs.map(([{ linked, ...row }, live], i) => ({
    row: {
      ...row,
      id: `row_${i}`,
      userId: `user_${i}`,
      stripeSubscriptionId: linked ? `sub_${i}` : null,
    } satisfies Row,
    live,
  })),
);

function load(world: Array<{ row: Row; live: Live }>) {
  table.clear();
  stripeState.clear();
  retrieved.length = 0;
  updates = 0;
  for (const { row, live } of world) {
    table.set(row.id, { ...row });
    if (row.stripeSubscriptionId)
      stripeState.set(row.stripeSubscriptionId, live);
  }
}

const tableJson = () => JSON.stringify([...table.values()]);

/** Whether the job's query picks this row up, at the time of the run. */
function isSuspect(row: Row) {
  return (
    ENTITLING.includes(row.status) &&
    row.stripeSubscriptionId !== null &&
    row.currentPeriodEnd !== null &&
    row.currentPeriodEnd.getTime() < Date.now() - GRACE_MS
  );
}

async function run(dryRun = false) {
  const { GET } = await import("@/app/api/cron/reconcile-subscriptions/route");
  const response = await GET(
    new NextRequest(
      `http://localhost:3000/api/cron/reconcile-subscriptions${dryRun ? "?dryRun=1" : ""}`,
      { headers: { authorization: "Bearer test-secret" } },
    ),
  );
  expect(response.status).toBe(200);
  return (await response.json()).data as {
    inspected: number;
    corrected: number;
    unreachable: number;
  };
}

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "test-secret");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/cron/reconcile-subscriptions (property)", () => {
  it("a dry run writes nothing and reports what a real run would correct", async () => {
    await fc.assert(
      fc.asyncProperty(aWorld, async (world) => {
        load(world);
        const before = tableJson();
        const expected = [...table.values()].filter((row) => {
          const live = stripeState.get(row.stripeSubscriptionId ?? "");
          return (
            isSuspect(row) &&
            live !== undefined &&
            live !== "down" &&
            subscriptionStatusFor(live.status) !== row.status
          );
        }).length;

        const report = await run(true);

        expect(updates).toBe(0);
        expect(tableJson()).toBe(before);
        expect(report.corrected).toBe(expected);
      }),
      { numRuns: 100 },
    );
  });

  it("puts every readable suspect row on Stripe's status and touches nothing else", async () => {
    await fc.assert(
      fc.asyncProperty(aWorld, async (world) => {
        load(world);
        const before = new Map(
          [...table.values()].map((r) => [r.id, { ...r }]),
        );

        await run();

        for (const [id, was] of before) {
          const now = table.get(id)!;
          const live = stripeState.get(was.stripeSubscriptionId ?? "");

          if (!isSuspect(was) || live === undefined || live === "down") {
            expect(now).toEqual(was);
            continue;
          }
          expect(now.status).toBe(subscriptionStatusFor(live.status));
          expect(now.plan).toBe(was.plan);
          expect(now.stripeSubscriptionId).toBe(was.stripeSubscriptionId);
          expect(now.currentPeriodEnd?.getTime()).toBe(live.periodEnd * 1000);
        }
      }),
      { numRuns: 100 },
    );
  });

  it("a second run corrects nothing and does not re-read paid-up rows", async () => {
    await fc.assert(
      fc.asyncProperty(aWorld, async (world) => {
        load(world);
        await run();
        const afterFirst = tableJson();
        retrieved.length = 0;

        const second = await run();

        expect(second.corrected).toBe(0);
        expect(tableJson()).toBe(afterFirst);
        for (const id of retrieved) {
          const live = stripeState.get(id);
          if (live === undefined || live === "down") continue;
          // Stripe says this subscription is paid up past the grace window:
          // the first run moved its date, so the query no longer matches it.
          const paidUp =
            ENTITLING.includes(subscriptionStatusFor(live.status)) &&
            live.periodEnd * 1000 >= Date.now() - GRACE_MS;
          expect(paidUp).toBe(false);
        }
      }),
      { numRuns: 100 },
    );
  });
});
