/**
 * A remedy that acts on the same thing as the searched medication must not be
 * presented as something to take "alongside your medication".
 *
 * Seen live: searching Lisinopril (an ACE inhibitor) led with Hibiscus,
 * labelled Complementary with the chip "ACE inhibition", while Hibiscus's own
 * precautions say it may lower blood pressure and may interact with blood
 * pressure medications. Two blood-pressure-lowering things together is the
 * hazard, not a complement.
 */

import { describe, expect, it } from "vitest";
import {
  allNaturalRemedies,
  pharmaceuticals,
  remedyMappings,
} from "@/prisma/seed-data";
import { combinationCaution } from "@/lib/combination-caution";

type SeedRemedy = (typeof allNaturalRemedies)[number];

function seedDrug(name: string) {
  const drug = pharmaceuticals.find((p) => p.name === name);
  if (!drug) throw new Error(`no seeded drug ${name}`);
  return {
    name: drug.name,
    category: drug.category,
    description: drug.description,
    ingredients: JSON.parse(drug.ingredients) as string[],
  };
}

function seedRemedy(name: string, matchingNutrients: string[] = []) {
  const remedy = allNaturalRemedies.find((r: SeedRemedy) => r.name === name);
  if (!remedy) throw new Error(`no seeded remedy ${name}`);
  return {
    name: remedy.name,
    ingredients: JSON.parse(remedy.ingredients) as string[],
    benefits: JSON.parse(remedy.benefits) as string[],
    precautions: remedy.precautions,
    matchingNutrients,
  };
}

function cautionForSeededMapping(drugName: string, remedyName: string) {
  const mapping = remedyMappings.find(
    (m) =>
      m.pharmaceuticalName === drugName && m.naturalRemedyName === remedyName,
  );
  if (!mapping) throw new Error(`no mapping ${drugName} -> ${remedyName}`);
  return combinationCaution(
    seedDrug(drugName),
    seedRemedy(remedyName, JSON.parse(mapping.matchingNutrients) as string[]),
  );
}

describe("combinationCaution", () => {
  it("flags Hibiscus beside Lisinopril as the same effect on blood pressure", () => {
    expect(cautionForSeededMapping("Lisinopril", "Hibiscus")).toEqual({
      kind: "same-effect",
      effect: "blood pressure",
    });
  });

  it("flags Olive Leaf Extract beside Lisinopril (its chip is 'ACE inhibition')", () => {
    expect(cautionForSeededMapping("Lisinopril", "Olive Leaf Extract")).toEqual(
      { kind: "same-effect", effect: "blood pressure" },
    );
  });

  it("flags Garlic beside Lisinopril as blood pressure support", () => {
    expect(
      cautionForSeededMapping("Lisinopril", "Garlic (Allium sativum)"),
    ).toEqual({ kind: "same-effect", effect: "blood pressure" });
  });

  it("leaves no Lisinopril mapping presented without a caution", () => {
    const lisinopril = remedyMappings.filter(
      (m) => m.pharmaceuticalName === "Lisinopril",
    );
    expect(lisinopril.length).toBeGreaterThan(0);
    for (const mapping of lisinopril) {
      expect(
        cautionForSeededMapping("Lisinopril", mapping.naturalRemedyName),
        mapping.naturalRemedyName,
      ).not.toBeNull();
    }
  });

  it("reads a precaution that names the drug's class as an interaction", () => {
    // Garlic's precautions warn about bleeding; beside an antiplatelet that is
    // an interaction the precautions themselves name.
    expect(
      combinationCaution(
        {
          name: "Aspirin",
          category: "Pain Reliever (Antiplatelet)",
          description: "Antiplatelet pain reliever.",
        },
        seedRemedy("Garlic (Allium sativum)", ["Allicin"]),
      ),
    ).toEqual({ kind: "precaution", effect: "bleeding" });
  });

  it("covers the classes generically, not one row", () => {
    const diabetesDrug = {
      name: "Glucoblock",
      category: "Diabetes (Biguanide)",
      description: "Lowers blood sugar.",
    };
    expect(
      combinationCaution(diabetesDrug, {
        name: "Some Bark",
        benefits: ["Blood sugar support"],
      }),
    ).toEqual({ kind: "same-effect", effect: "blood sugar" });

    const sedative = {
      name: "Sleepwell",
      category: "Sleep Aid (Hypnotic)",
      description: "Short-term treatment of insomnia.",
    };
    expect(
      combinationCaution(sedative, {
        name: "Some Root",
        benefits: ["Antioxidant"],
        precautions: "May cause drowsiness. Avoid with sedatives.",
      }),
    ).toEqual({ kind: "precaution", effect: "sedation" });
  });

  it("stays quiet when the remedy does not act on what the drug acts on", () => {
    expect(
      combinationCaution(seedDrug("Lisinopril"), {
        name: "Probiotic",
        benefits: ["Digestive health"],
        precautions: "Generally safe.",
      }),
    ).toBeNull();
  });

  it("does not read the drug's own interactions text as what the drug is", () => {
    // Lisinopril's benefits mention diabetes ("Kidney protection in
    // diabetes"); that does not make it a blood-sugar drug.
    expect(
      combinationCaution(seedDrug("Lisinopril"), {
        name: "Some Bark",
        benefits: ["Blood sugar support"],
      }),
    ).toBeNull();
  });
});

describe("combinationCaution, statins", () => {
  it("does not call CoQ10 statin-like because statins deplete it", () => {
    expect(
      cautionForSeededMapping("Atorvastatin", "CoQ10 (Coenzyme Q10)"),
    ).toBeNull();
  });

  it("flags a remedy that is itself statin-like", () => {
    expect(
      combinationCaution(seedDrug("Atorvastatin"), {
        name: "Red Yeast Rice",
        ingredients: ["Monacolin K"],
      }),
    ).toEqual({ kind: "same-effect", effect: "cholesterol (statin-like)" });
  });
});

describe("combinationCaution, drugs known only by name", () => {
  it("recognises an OpenFDA record by its generic-name stem", () => {
    expect(
      combinationCaution(
        {
          name: "ZESTRIL",
          genericName: "LISINOPRIL",
          category: "HUMAN PRESCRIPTION DRUG LABEL",
        },
        { name: "Hibiscus", benefits: ["Blood pressure support"] },
      ),
    ).toEqual({ kind: "same-effect", effect: "blood pressure" });
  });

  it("recognises a typed query with no category (the AI path)", () => {
    expect(
      combinationCaution(
        { name: "natural options while on losartan" },
        { name: "Olive Leaf Extract", benefits: ["Blood pressure support"] },
      ),
    ).toEqual({ kind: "same-effect", effect: "blood pressure" });
  });

  it("does not read 'April' as an ACE inhibitor", () => {
    expect(
      combinationCaution(
        { name: "Somedrug", description: "Label revised April 2024." },
        { name: "Hibiscus", benefits: ["Blood pressure support"] },
      ),
    ).toBeNull();
  });
});

/**
 * Seen live: searching Ibuprofen showed White Willow Bark as "Similar use".
 * Willow bark is a source of salicin, which acts like aspirin; beside an NSAID
 * the two add up. Turmeric sat beside it as "Complementary" though its own
 * precautions warn about blood thinners.
 */
describe("combinationCaution, NSAID pain relievers", () => {
  const nsaidLike = {
    kind: "same-effect",
    effect: "pain and inflammation (NSAID-like)",
  };

  it("flags White Willow Bark beside Ibuprofen as the same effect", () => {
    expect(cautionForSeededMapping("Ibuprofen", "White Willow Bark")).toEqual(
      nsaidLike,
    );
  });

  it("flags White Willow Bark beside Aspirin as the same effect", () => {
    expect(cautionForSeededMapping("Aspirin", "White Willow Bark")).toEqual(
      nsaidLike,
    );
  });

  it("reads Turmeric's blood-thinner precaution beside Ibuprofen and Naproxen", () => {
    for (const drug of ["Ibuprofen", "Naproxen"]) {
      expect(
        cautionForSeededMapping(drug, "Turmeric (Curcumin)"),
        drug,
      ).toEqual({ kind: "precaution", effect: "bleeding" });
    }
  });

  it("flags a remedy whose mapping chip is COX-2 inhibition beside Celecoxib", () => {
    expect(cautionForSeededMapping("Celecoxib", "Turmeric (Curcumin)")).toEqual(
      nsaidLike,
    );
  });

  it("flags a remedy used for pain the way an NSAID is", () => {
    expect(
      combinationCaution(seedDrug("Ibuprofen"), {
        name: "Some Root",
        benefits: ["Anti-inflammatory", "Pain relief"],
      }),
    ).toEqual(nsaidLike);
  });

  it("does not flag a remedy that is only anti-inflammatory", () => {
    expect(
      combinationCaution(seedDrug("Ibuprofen"), {
        name: "Some Resin",
        benefits: ["Anti-inflammatory", "Joint health"],
        precautions: "Generally well tolerated.",
      }),
    ).toBeNull();
  });

  it("reads a precaution that names NSAIDs", () => {
    expect(
      combinationCaution(seedDrug("Naproxen"), {
        name: "Some Leaf",
        benefits: ["Antioxidant"],
        precautions: "Avoid with NSAIDs.",
      }),
    ).toEqual({ kind: "precaution", effect: "NSAID pain relievers" });
  });

  it("recognises -profen and -fenac names from OpenFDA and typed queries", () => {
    const willow = { name: "White Willow Bark", ingredients: ["Salicin"] };
    expect(
      combinationCaution(
        {
          name: "VOLTAREN",
          genericName: "DICLOFENAC SODIUM",
          category: "HUMAN OTC DRUG LABEL",
        },
        willow,
      ),
    ).toEqual(nsaidLike);
    expect(
      combinationCaution(
        { name: "something natural instead of ketoprofen" },
        willow,
      ),
    ).toEqual(nsaidLike);
  });
});

/**
 * Every class, across the drugs people actually search for. Each case is a
 * remedy whose own text says it acts on the same thing, or whose precautions
 * warn about the drug's class; a seeded mapping where one exists.
 */
describe("combinationCaution, across drug classes", () => {
  const sameEffect = (effect: string) => ({ kind: "same-effect", effect });
  const precaution = (effect: string) => ({ kind: "precaution", effect });

  it.each([
    ["Losartan", "Olive Leaf Extract"], // ARB
    ["Amlodipine", "Hawthorn Berry"], // calcium channel blocker
    ["Metoprolol", "Hawthorn Berry"], // beta blocker
    ["Hydrochlorothiazide", "Hibiscus"], // thiazide diuretic
  ])("flags %s beside %s as the same effect on blood pressure", (d, r) => {
    expect(cautionForSeededMapping(d, r)).toEqual(sameEffect("blood pressure"));
  });

  it("flags Magnesium beside Amlodipine (its chip is 'Calcium channel effects')", () => {
    expect(
      cautionForSeededMapping("Amlodipine", "Magnesium Glycinate"),
    ).toEqual(sameEffect("blood pressure"));
  });

  it("flags Dandelion beside Hydrochlorothiazide: a diuretic beside a diuretic", () => {
    // Its chip is "Herbal diuretic" and its precautions name diuretics.
    expect(
      cautionForSeededMapping("Hydrochlorothiazide", "Dandelion Root"),
    ).toEqual(sameEffect("blood pressure"));
  });

  it("flags Dandelion beside Furosemide, a loop diuretic", () => {
    expect(cautionForSeededMapping("Furosemide", "Dandelion Root")).toEqual(
      sameEffect("blood pressure"),
    );
  });

  it.each(["Hydrochlorothiazide", "Furosemide"])(
    "leaves magnesium beside %s alone: it replaces what the diuretic depletes",
    (drug) => {
      // Furosemide's chip is "Repletes diuretic-depleted magnesium".
      expect(cautionForSeededMapping(drug, "Magnesium Glycinate")).toBeNull();
    },
  );

  it.each(["Warfarin", "Apixaban", "Clopidogrel"])(
    "reads Ginkgo's bleeding precaution beside %s",
    (drug) => {
      // Blood thinners carry no mappings; a typed search still meets remedies.
      expect(
        combinationCaution(seedDrug(drug), seedRemedy("Ginkgo Biloba")),
      ).toEqual(precaution("bleeding"));
    },
  );

  it.each(["Zolpidem", "Alprazolam"])(
    "flags Valerian beside %s as the same effect on sedation",
    (drug) => {
      expect(cautionForSeededMapping(drug, "Valerian Root")).toEqual(
        sameEffect("sedation"),
      );
    },
  );

  it.each(["Sertraline", "Fluoxetine"])(
    "flags St. John's Wort beside %s as the same effect on serotonin",
    (drug) => {
      expect(
        combinationCaution(
          seedDrug(drug),
          seedRemedy("St. Johns Wort (Hypericum perforatum)"),
        ),
      ).toEqual(sameEffect("serotonin"));
    },
  );

  it.each([
    ["Metformin", "Berberine"],
    ["Glipizide", "Gymnema Sylvestre"],
  ])("flags %s beside %s as the same effect on blood sugar", (d, r) => {
    expect(cautionForSeededMapping(d, r)).toEqual(sameEffect("blood sugar"));
  });

  it("recognises insulin from an OpenFDA record and flags Berberine", () => {
    expect(
      combinationCaution(
        {
          name: "HUMALOG",
          genericName: "INSULIN LISPRO",
          category: "HUMAN PRESCRIPTION DRUG LABEL",
        },
        seedRemedy("Berberine"),
      ),
    ).toEqual(sameEffect("blood sugar"));
  });

  it.each(["Simvastatin", "Rosuvastatin"])(
    "flags red yeast rice beside %s as statin-like",
    (drug) => {
      expect(
        combinationCaution(seedDrug(drug), {
          name: "Red Yeast Rice",
          ingredients: ["Monacolin K"],
        }),
      ).toEqual(sameEffect("cholesterol (statin-like)"));
    },
  );

  it.each([
    ["Simvastatin", "CoQ10 (Coenzyme Q10)"],
    ["Omeprazole", "Slippery Elm"],
  ])("leaves %s beside %s without a caution", (d, r) => {
    expect(cautionForSeededMapping(d, r)).toBeNull();
  });
});
