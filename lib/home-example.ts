/**
 * The static example result on the home page.
 *
 * It shows what a search returns before anyone has searched, so it must say
 * nothing the catalogue does not. Every value here is copied from the seed
 * data (`prisma/seed-data`): the Omeprazole mappings, their Replacement Types
 * and Similarity Scores, and each Natural Remedy's description, Evidence
 * Level and one of its references. `__tests__/lib/home-example.test.ts` fails the build if the two
 * drift apart, so edit the seed and this file together or not at all.
 *
 * Omeprazole is the example because it carries one mapping of each
 * Replacement Type that `combinationCaution` leaves unflagged, so the three
 * labels appear side by side and each is the label a live search prints.
 * It used to be Ibuprofen, until White Willow Bark (salicin, aspirin-like)
 * turned out to need a "same effect" warning there, not "Similar use".
 */

import type { ReplacementType } from "@/lib/types";

interface ExampleMapping {
  remedy: string;
  replacementType: ReplacementType;
  /** 0 to 1, as stored on the Remedy Mapping. */
  similarityScore: number;
  /** As stored on the Natural Remedy: "Strong", "Moderate", ... */
  evidenceLevel: string;
  description: string;
  /** First author and year of a reference the seed lists for the remedy. */
  source: string;
}

interface ExampleResult {
  drug: string;
  category: string;
  mappings: readonly ExampleMapping[];
}

export const HOME_EXAMPLE: ExampleResult = {
  drug: "Omeprazole",
  category: "Digestive (Proton Pump Inhibitor)",
  mappings: [
    {
      remedy: "DGL Licorice",
      replacementType: "Alternative",
      similarityScore: 0.68,
      evidenceLevel: "Moderate",
      description:
        "Deglycyrrhizinated licorice for digestive comfort without blood pressure effects of regular licorice.",
      source: "Raveendra KR, et al., 2012",
    },
    {
      remedy: "Zinc Carnosine",
      replacementType: "Complementary",
      similarityScore: 0.6,
      evidenceLevel: "Moderate",
      description:
        "Chelated zinc compound specifically supporting stomach and intestinal lining health.",
      source: "Mahmood A, et al., 2007",
    },
    {
      remedy: "Digestive Enzymes",
      replacementType: "Supportive",
      similarityScore: 0.5,
      evidenceLevel: "Moderate",
      description:
        "Supplemental enzymes supporting breakdown and absorption of proteins, fats, and carbohydrates.",
      source: "Ianiro G, et al., 2016",
    },
  ],
};
