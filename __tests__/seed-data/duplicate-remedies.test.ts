import { describe, expect, it } from "vitest";
import {
  allNaturalRemedies,
  naturalRemedySources,
  seededNaturalRemedies,
} from "@/prisma/seed-data";
import { assertUniqueRemedyNames } from "@/prisma/seed-data/duplicate-remedies";

const source = (name: string, ...remedyNames: string[]) => ({
  source: name,
  remedies: remedyNames.map((n) => ({ name: n, from: name })),
});

describe("assertUniqueRemedyNames", () => {
  it("returns every remedy in source order when names are unique", () => {
    const remedies = assertUniqueRemedyNames([
      source("a", "Yarrow", "Sage"),
      source("b", "Thyme"),
    ]);

    expect(remedies.map((r) => `${r.name}@${r.from}`)).toEqual([
      "Yarrow@a",
      "Sage@a",
      "Thyme@b",
    ]);
  });

  it("refuses a name curated in two sources, naming both", () => {
    expect(() =>
      assertUniqueRemedyNames([source("a", "Yarrow"), source("b", "Yarrow")]),
    ).toThrow(/"Yarrow" is curated in a, b/);
  });

  it("refuses a name repeated inside one source", () => {
    expect(() =>
      assertUniqueRemedyNames([source("a", "Yarrow", "Yarrow")]),
    ).toThrow(/"Yarrow" is curated in a, a/);
  });

  it("lists every duplicated name, not just the first", () => {
    expect(() =>
      assertUniqueRemedyNames([
        source("a", "Yarrow", "Sage"),
        source("b", "Yarrow", "Sage"),
      ]),
    ).toThrow(/"Yarrow"[\s\S]*"Sage"/);
  });
});

describe("seeded natural remedies", () => {
  it("lists every remedy array, in the same order as allNaturalRemedies", () => {
    expect(naturalRemedySources.flatMap((s) => s.remedies)).toEqual(
      allNaturalRemedies,
    );
  });

  it("seeds every curated entry, one per name", () => {
    const names = seededNaturalRemedies.map((r) => r.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names.length).toBe(488);
    expect(seededNaturalRemedies).toEqual(allNaturalRemedies);
  });
});
