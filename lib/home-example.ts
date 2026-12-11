/**
 * The static example result on the home page.
 *
 * It shows what a search returns before anyone has searched, so it must say
 * nothing the catalogue does not. Every value here is copied from the seed
 * data (`prisma/seed-data`): the Ibuprofen mappings, their Replacement Types
 * and Similarity Scores, and each Natural Remedy's description and Evidence
 * Level. `__tests__/lib/home-example.test.ts` fails the build if the two
 * drift apart, so edit the seed and this file together or not at all.
 *
 * Ibuprofen is the example because it carries one mapping of each
 * Replacement Type, so the three labels appear side by side.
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
}

interface ExampleResult {
  drug: string;
  category: string;
  mappings: readonly ExampleMapping[];
}

export const HOME_EXAMPLE: ExampleResult = {
  drug: "Ibuprofen",
  category: "Pain Reliever (NSAID)",
  mappings: [
    {
      remedy: "White Willow Bark",
      replacementType: "Alternative",
      similarityScore: 0.78,
      evidenceLevel: "Moderate",
      description:
        "Natural source of salicin, the precursor to aspirin, used for pain and inflammation.",
    },
    {
      remedy: "Turmeric (Curcumin)",
      replacementType: "Complementary",
      similarityScore: 0.75,
      evidenceLevel: "Strong",
      description:
        "Golden spice containing curcumin, a powerful anti-inflammatory and antioxidant compound used for centuries in traditional medicine.",
    },
    {
      remedy: "Omega-3 Fish Oil (EPA/DHA)",
      replacementType: "Supportive",
      similarityScore: 0.6,
      evidenceLevel: "Strong",
      description:
        "Essential fatty acids from fish supporting cardiovascular, brain, and inflammatory health.",
    },
  ],
};
