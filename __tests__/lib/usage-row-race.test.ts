/**
 * Two first requests of the day racing to create the same usage row.
 *
 * Seen on a new account's first load: the dashboard fired two /api/usage
 * requests at once, both upserts missed the row, both tried to insert it, and
 * the loser's unique violation (P2002) became a 500. The loser must instead
 * read the row the winner made.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

const mockUpsert = vi.fn();
const mockUpdateMany = vi.fn();
const mockFindUnique = vi.fn();
const mockSubFindUnique = vi.fn();
const mockGetTrialStatus = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    usageRecord: {
      upsert: (...a: unknown[]) => mockUpsert(...a),
      updateMany: (...a: unknown[]) => mockUpdateMany(...a),
      findUnique: (...a: unknown[]) => mockFindUnique(...a),
    },
    subscription: { findUnique: (...a: unknown[]) => mockSubFindUnique(...a) },
  },
}));

vi.mock("@/lib/trial", () => ({
  getTrialStatus: (...a: unknown[]) => mockGetTrialStatus(...a),
}));

const row = {
  searches: 0,
  aiSearches: 0,
  exports: 0,
  comparisons: 0,
  date: new Date("2026-12-26T00:00:00Z"),
};

const uniqueViolation = Object.assign(
  new Error("Unique constraint failed on the fields: (`userId`,`date`)"),
  { code: "P2002" },
);

beforeEach(() => {
  vi.clearAllMocks();
  mockGetTrialStatus.mockResolvedValue({ isActive: false });
  mockSubFindUnique.mockResolvedValue(null);
});

describe("the usage row race", () => {
  it("reads today's usage when another request created the row first", async () => {
    mockUpsert.mockRejectedValueOnce(uniqueViolation).mockResolvedValue(row);
    const { getTodayUsage } = await import("@/lib/analytics/usage-tracker");

    await expect(getTodayUsage("user-1")).resolves.toMatchObject({
      searches: 0,
    });
  });

  it("still counts an increment that lost the race to create the row", async () => {
    mockUpsert
      .mockRejectedValueOnce(uniqueViolation)
      .mockResolvedValue({ ...row, searches: 1 });
    const { incrementUsage } = await import("@/lib/analytics/usage-tracker");

    await expect(incrementUsage("user-1", "searches")).resolves.toMatchObject({
      newCount: 1,
    });
    expect(mockUpsert).toHaveBeenCalledTimes(2);
  });

  it("reserves quota when the row was created by a racing request", async () => {
    mockUpsert.mockRejectedValueOnce(uniqueViolation).mockResolvedValue(row);
    mockUpdateMany.mockResolvedValue({ count: 1 });
    mockFindUnique.mockResolvedValue({ ...row, searches: 1 });
    const { tryConsumeUsage } = await import("@/lib/analytics/usage-tracker");

    await expect(tryConsumeUsage("user-1", "searches")).resolves.toMatchObject({
      allowed: true,
    });
  });

  it("does not swallow any other database error", async () => {
    mockUpsert.mockRejectedValue(new Error("connection refused"));
    const { getTodayUsage } = await import("@/lib/analytics/usage-tracker");

    await expect(getTodayUsage("user-1")).rejects.toThrow("connection refused");
  });
});
