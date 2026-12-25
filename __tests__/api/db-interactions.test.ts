/**
 * Tests for lib/db/interactions.ts
 *
 * What a caller is told about a list of typed names: the interactions found,
 * and which names were never checked. How a name reaches a recorded row is
 * covered in __tests__/lib/interaction-identity.test.ts.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));

const mockInteractions = vi.fn();
const mockPharmaceuticals = vi.fn();
const mockRemedies = vi.fn();

vi.mock("@/lib/db/client", () => ({
  prisma: {
    drugInteraction: { findMany: () => mockInteractions() },
    pharmaceutical: { findMany: () => mockPharmaceuticals() },
    naturalRemedy: { findMany: () => mockRemedies() },
  },
}));

import {
  findInteractionsBySubstance,
  checkMultipleInteractions,
} from "@/lib/db/interactions";

function row(
  id: string,
  remedy: string,
  drug: string,
  severity: string,
): Record<string, unknown> {
  return {
    id,
    substanceA: remedy,
    substanceAType: "natural_remedy",
    substanceB: drug,
    substanceBType: "pharmaceutical",
    severity,
  };
}

const ids = (rows: { id: string }[] | null | undefined) =>
  rows?.map(({ id }) => id);

describe("lib/db/interactions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInteractions.mockResolvedValue([
      row("mild", "Ginger", "Warfarin", "mild"),
      row("odd", "Garlic", "Warfarin", "unheard_of"),
      row("contra", "St. John's Wort", "Warfarin", "contraindicated"),
      row("severe", "St. John's Wort", "SSRIs", "severe"),
    ]);
    mockPharmaceuticals.mockResolvedValue([
      {
        name: "Sertraline",
        genericName: null,
        category: "Antidepressant (SSRI)",
        ingredients: ["Sertraline hydrochloride"],
        description: "SSRI for depression. Brand name Zoloft.",
      },
    ]);
    mockRemedies.mockResolvedValue([{ name: "Vitamin C" }]);
  });

  describe("checkMultipleInteractions", () => {
    it("finds a class interaction for a brand name", async () => {
      const result = await checkMultipleInteractions([
        "Zoloft",
        "St Johns Wort",
      ]);

      expect(ids(result.interactions)).toEqual(["severe"]);
      expect(result.unrecognized).toEqual([]);
    });

    it("checks every pair and puts the most severe first, unknown last", async () => {
      const result = await checkMultipleInteractions([
        "Garlic",
        "Ginger",
        "Warfarin",
        "St. John's Wort",
      ]);

      expect(ids(result.interactions)).toEqual(["contra", "mild", "odd"]);
    });

    it("answers none for two substances it knows", async () => {
      expect(
        await checkMultipleInteractions(["Vitamin C", "Warfarin"]),
      ).toEqual({
        interactions: [],
        checked: ["Vitamin C", "Warfarin"],
        unrecognized: [],
      });
    });

    it("names what it could not identify instead of counting it as clear", async () => {
      expect(await checkMultipleInteractions(["Warfarin", "asdf"])).toEqual({
        interactions: [],
        checked: ["Warfarin"],
        unrecognized: ["asdf"],
      });
    });

    it("has nothing to check in an empty list", async () => {
      expect(await checkMultipleInteractions([])).toEqual({
        interactions: [],
        checked: [],
        unrecognized: [],
      });
      expect(mockInteractions).not.toHaveBeenCalled();
    });
  });

  describe("findInteractionsBySubstance", () => {
    it("returns what is recorded, most severe first", async () => {
      expect(ids(await findInteractionsBySubstance("St. John's Wort"))).toEqual(
        ["contra", "severe"],
      );
    });

    it("returns an empty list for a substance it knows with none recorded", async () => {
      expect(await findInteractionsBySubstance("Vitamin C")).toEqual([]);
    });

    it("returns null, not an empty list, for one it cannot identify", async () => {
      expect(await findInteractionsBySubstance("asdf")).toBeNull();
    });
  });
});
