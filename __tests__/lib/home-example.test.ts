/**
 * The home page's example result says only what the catalogue says.
 *
 * It is shown before anyone searches, labelled as an example, so a value that
 * drifted from the seed would be an invented claim on the front page.
 */

import { describe, it, expect } from "vitest";
import {
  allNaturalRemedies,
  pharmaceuticals,
  remedyMappings,
} from "@/prisma/seed-data";
import { HOME_EXAMPLE } from "@/lib/home-example";
import { MIN_DISPLAY_SIMILARITY } from "@/lib/remedy-matcher";

describe("home page example result", () => {
  it("names a seeded drug with its seeded category", () => {
    const drug = pharmaceuticals.find((p) => p.name === HOME_EXAMPLE.drug);
    expect(drug).toBeDefined();
    expect(drug?.category).toBe(HOME_EXAMPLE.category);
  });

  it("copies each mapping's label and score from the seed", () => {
    for (const example of HOME_EXAMPLE.mappings) {
      const mapping = remedyMappings.find(
        (m) =>
          m.pharmaceuticalName === HOME_EXAMPLE.drug &&
          m.naturalRemedyName === example.remedy,
      );
      expect(mapping, example.remedy).toBeDefined();
      expect(mapping?.replacementType).toBe(example.replacementType);
      expect(mapping?.similarityScore).toBe(example.similarityScore);
    }
  });

  it("copies each remedy's description and evidence level from the seed", () => {
    for (const example of HOME_EXAMPLE.mappings) {
      const remedy = allNaturalRemedies.find((r) => r.name === example.remedy);
      expect(remedy, example.remedy).toBeDefined();
      expect(remedy?.description).toBe(example.description);
      expect(remedy?.evidenceLevel).toBe(example.evidenceLevel);
    }
  });

  it("shows only mappings a real search would display", () => {
    for (const example of HOME_EXAMPLE.mappings) {
      expect(example.similarityScore).toBeGreaterThanOrEqual(
        MIN_DISPLAY_SIMILARITY,
      );
    }
  });

  it("shows each of the three labels once", () => {
    const labels = HOME_EXAMPLE.mappings.map((m) => m.replacementType);
    expect([...labels].sort()).toEqual([
      "Alternative",
      "Complementary",
      "Supportive",
    ]);
  });
});
