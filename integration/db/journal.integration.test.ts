import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { prisma, createTestUser } from "../setup/setup";
import { createJournalEntry } from "@/lib/db/journal";

/**
 * The journal form sends a fresh random remedyId when someone types a remedy
 * name instead of picking one. Without resolving the name, the same remedy
 * splits into two tracked remedies with two separate trend charts.
 */
describe("Journal DB Integration", () => {
  let testUserId: string;

  beforeEach(async () => {
    const user = await createTestUser();
    testUserId = user.id;
  });

  afterEach(async () => {
    await prisma.remedyJournal.deleteMany({ where: { userId: testUserId } });
    await prisma.user.deleteMany({ where: { id: testUserId } });
  });

  const entry = (remedyId: string, remedyName: string, date: string) => ({
    remedyId,
    remedyName,
    date,
    rating: 4,
  });

  it("files a typed name under the remedy already tracked by that name", async () => {
    const first = await createJournalEntry(
      testUserId,
      entry(crypto.randomUUID(), "Magnesium Glycinate", "2026-12-01"),
    );

    const second = await createJournalEntry(
      testUserId,
      entry(crypto.randomUUID(), "magnesium glycinate ", "2026-12-02"),
    );

    expect(second.remedyId).toBe(first.remedyId);
    expect(second.remedyName).toBe("Magnesium Glycinate");
  });

  it("files a typed name under the catalogue remedy of that name", async () => {
    const remedy = await prisma.naturalRemedy.create({
      data: {
        name: `Test Remedy ${crypto.randomUUID().slice(0, 8)}`,
        category: "Herbal",
      },
    });
    try {
      const created = await createJournalEntry(
        testUserId,
        entry(crypto.randomUUID(), remedy.name.toUpperCase(), "2026-12-03"),
      );

      expect(created.remedyId).toBe(remedy.id);
      expect(created.remedyName).toBe(remedy.name);
    } finally {
      await prisma.remedyJournal.deleteMany({ where: { userId: testUserId } });
      await prisma.naturalRemedy.delete({ where: { id: remedy.id } });
    }
  });

  it("keeps the id it was given for a remedy it has never seen", async () => {
    const id = crypto.randomUUID();
    const created = await createJournalEntry(
      testUserId,
      entry(id, "Something Brand New", "2026-12-04"),
    );

    expect(created.remedyId).toBe(id);
  });
});
