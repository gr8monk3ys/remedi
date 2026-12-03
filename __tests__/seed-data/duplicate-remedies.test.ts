import { describe, expect, it } from "vitest";
import {
  allNaturalRemedies,
  naturalRemedySources,
  seededNaturalRemedies,
} from "@/prisma/seed-data";
import {
  DUPLICATE_REMEDY_SURVIVORS,
  resolveDuplicateRemedies,
} from "@/prisma/seed-data/duplicate-remedies";

const source = (name: string, ...remedyNames: string[]) => ({
  source: name,
  remedies: remedyNames.map((n) => ({ name: n, from: name })),
});

describe("resolveDuplicateRemedies", () => {
  it("keeps the named survivor, wherever it sits in file order", () => {
    const { remedies, dropped } = resolveDuplicateRemedies(
      [source("a", "Yarrow", "Sage"), source("b", "Yarrow", "Thyme")],
      { Yarrow: "b" },
    );

    expect(remedies.map((r) => `${r.name}@${r.from}`)).toEqual([
      "Sage@a",
      "Yarrow@b",
      "Thyme@b",
    ]);
    expect(dropped).toEqual([{ name: "Yarrow", source: "a", keptFrom: "b" }]);
  });

  it("refuses a duplicate that names no survivor", () => {
    expect(() =>
      resolveDuplicateRemedies(
        [source("a", "Yarrow"), source("b", "Yarrow")],
        {},
      ),
    ).toThrow(/"Yarrow" is curated in a and b/);
  });

  it("refuses a survivor that is not one of the duplicated sources", () => {
    expect(() =>
      resolveDuplicateRemedies([source("a", "Yarrow"), source("b", "Yarrow")], {
        Yarrow: "c",
      }),
    ).toThrow(/survivor c is not one of a, b/);
  });

  it("refuses a name repeated inside one source", () => {
    expect(() =>
      resolveDuplicateRemedies([source("a", "Yarrow", "Yarrow")], {
        Yarrow: "a",
      }),
    ).toThrow(/appears more than once in a, a/);
  });

  it("refuses a survivor entry once its pair is resolved", () => {
    expect(() =>
      resolveDuplicateRemedies([source("a", "Yarrow")], { Yarrow: "a" }),
    ).toThrow(/no longer duplicated/);
  });
});

describe("seeded natural remedies", () => {
  it("lists every remedy array, in the same order as allNaturalRemedies", () => {
    expect(naturalRemedySources.flatMap((s) => s.remedies)).toEqual(
      allNaturalRemedies,
    );
  });

  it("seeds one entry per name", () => {
    const names = seededNaturalRemedies.remedies.map((r) => r.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names.length).toBe(488);
    expect(seededNaturalRemedies.dropped).toHaveLength(
      Object.keys(DUPLICATE_REMEDY_SURVIVORS).length,
    );
  });
});
