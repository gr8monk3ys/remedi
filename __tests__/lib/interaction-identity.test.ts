/**
 * Which recorded Drug Interactions a typed name reaches.
 *
 * Runs against the real curated rows, drugs and remedies: the bug these cover
 * was a checker that worked on tidy fixtures and answered "none found" for
 * sertraline and St. John's Wort.
 */

import { describe, it, expect } from "vitest";
import { drugInteractions } from "@/prisma/seeds/interactions";
import { allNaturalRemedies, pharmaceuticals } from "@/prisma/seed-data";
import {
  interactionsBetween,
  interactionsWith,
  isRecognized,
  recordedSubstances,
  resolveSubstance,
  type SubstanceRecord,
} from "@/lib/interactions/identity";

const CATALOGUE: SubstanceRecord[] = [
  ...pharmaceuticals.map((drug) => ({
    ...drug,
    kind: "drug" as const,
    ingredients: JSON.parse(drug.ingredients) as string[],
  })),
  ...allNaturalRemedies.map(({ name }) => ({
    name,
    kind: "remedy" as const,
  })),
  ...recordedSubstances(drugInteractions),
];

function between(a: string, b: string, catalogue = CATALOGUE): string[] {
  return interactionsBetween(
    [resolveSubstance(a, catalogue), resolveSubstance(b, catalogue)],
    drugInteractions,
  ).map((row) => `${row.substanceA} | ${row.substanceB} | ${row.severity}`);
}

function recognized(name: string): boolean {
  return isRecognized(resolveSubstance(name, CATALOGUE), drugInteractions);
}

const SJW_SSRI =
  "St. John's Wort | SSRIs (Selective Serotonin Reuptake Inhibitors) | severe";
const SJW_WARFARIN = "St. John's Wort | Warfarin | severe";
const GINKGO_WARFARIN = "Ginkgo Biloba | Warfarin | severe";

describe("interactionsBetween", () => {
  it.each([
    // The row names a class; the drug's curated category puts it there.
    ["sertraline", "St. John's Wort", SJW_SSRI],
    ["Fluoxetine", "St Johns Wort", SJW_SSRI],
    [
      "Pravastatin",
      "Kava",
      "Kava | Hepatotoxic Drugs (Acetaminophen, Statins, Methotrexate) | severe",
    ],
    [
      "Prednisone",
      "Echinacea",
      "Echinacea | Immunosuppressants (Cyclosporine, Tacrolimus, Corticosteroids) | moderate",
    ],
    [
      "Hydrochlorothiazide",
      "Vitamin D3",
      "Vitamin D (High Dose) | Thiazide Diuretics | moderate",
    ],
    // Spelling, punctuation, order and dose.
    ["warfarin", "St. John’s Wort", SJW_WARFARIN],
    ["warfarin", "saint johns wort", SJW_WARFARIN],
    ["Warfarin 5mg", "Ginkgo Biloba 1,000 mg", GINKGO_WARFARIN],
    ["Warfarin sodium 2.5 mg tablets", "ginkgo biloba", GINKGO_WARFARIN],
    ["Garlic", "Warfarin", "Garlic Supplements | Warfarin | moderate"],
    [
      "Alprazolam",
      "Valerian Root",
      "Valerian | Benzodiazepines (Diazepam, Alprazolam, Lorazepam) | moderate",
    ],
    [
      "omega-3",
      "warfarin",
      "Fish Oil (Omega-3 Fatty Acids) | Anticoagulants (Warfarin, Heparin) | mild",
    ],
    // A brand the catalogue names.
    ["Zoloft", "St. John's Wort", SJW_SSRI],
    ["Coumadin", "St. John's Wort", SJW_WARFARIN],
    [
      "Lipitor 20 mg",
      "Grapefruit",
      "Grapefruit/Grapefruit Juice | Statins (Simvastatin, Atorvastatin, Lovastatin) | severe",
    ],
    [
      "Xanax XR",
      "Valerian",
      "Valerian | Benzodiazepines (Diazepam, Alprazolam, Lorazepam) | moderate",
    ],
    // An alias in the catalogue, and a class typed as such.
    ["Curcumin", "warfarin", "Turmeric/Curcumin | Warfarin | moderate"],
    [
      "statins",
      "grapefruit",
      "Grapefruit/Grapefruit Juice | Statins (Simvastatin, Atorvastatin, Lovastatin) | severe",
    ],
    [
      "birth control",
      "St. John's Wort",
      "St. John's Wort | Oral Contraceptives (Birth Control Pills) | moderate",
    ],
  ])("finds %s + %s", (a, b, expected) => {
    expect(between(a, b)).toContain(expected);
    expect(between(b, a)).toContain(expected);
  });

  it("reaches the class of an FDA record through its generic name", () => {
    const zoloft: SubstanceRecord = {
      kind: "drug",
      name: "SERTRALINE DEPOT",
      genericName: "SERTRALINE HYDROCHLORIDE",
      category: "HUMAN PRESCRIPTION DRUG LABEL",
      ingredients: ["SERTRALINE HYDROCHLORIDE"],
    };

    expect(
      between("Sertraline Depot", "St. John's Wort", [...CATALOGUE, zoloft]),
    ).toEqual([SJW_SSRI]);
  });

  it("reaches a branded supplement through its ingredient, but not a salt", () => {
    const branded = (name: string, ingredient: string): SubstanceRecord => ({
      kind: "drug",
      name,
      category: "HUMAN OTC DRUG LABEL",
      ingredients: [ingredient],
    });
    const catalogue = [
      ...CATALOGUE,
      branded("Ironbrand", "FERROUS SULFATE"),
      branded("Saltbrand", "LEUCOVORIN CALCIUM"),
    ];

    expect(between("Ironbrand", "Levothyroxine", catalogue)).toEqual([
      "Iron Supplements | Levothyroxine (Thyroid Medication) | moderate",
    ]);
    expect(between("Saltbrand", "Levothyroxine", catalogue)).toEqual([]);
  });

  it.each([
    // A calcium salt is not a calcium supplement.
    ["atorvastatin calcium", "levothyroxine"],
    // "iron" inside another word.
    ["spironolactone", "levothyroxine"],
    // A Non-Benzodiazepine is not a benzodiazepine.
    ["Buspirone", "Valerian"],
    // "Nadolol (Beta-Blocker)" is about nadolol, not every beta blocker.
    ["Atenolol", "Green Tea Extract"],
    // Calcium is not a calcium channel blocker.
    ["Calcium", "Grapefruit"],
    ["calcium channel blockers", "levothyroxine"],
    // Sharing a row does not make two drugs the same: paracetamol is not a statin.
    ["Acetaminophen", "Grapefruit"],
    ["Vitamin C", "Warfarin"],
    ["Vitamin B12", "Warfarin"],
    ["Ibuprofen", "Chamomile"],
  ])("does not invent one for %s + %s", (a, b) => {
    expect(between(a, b)).toEqual([]);
  });

  it("finds every recorded pair when both sides are typed as recorded", () => {
    const missed = drugInteractions.filter(
      (row) =>
        !between(row.substanceA, row.substanceB).some((found) =>
          found.startsWith(`${row.substanceA} | ${row.substanceB} |`),
        ),
    );

    expect(missed).toEqual([]);
  });
});

describe("interactionsWith", () => {
  // Every one of these remedy pages said "No known drug interactions found".
  it.each([
    "St. Johns Wort (Hypericum perforatum)",
    "Garlic (Allium sativum)",
    "Kava (Piper methysticum)",
    "Licorice Root (Glycyrrhiza glabra)",
    "Valerian Root",
    "Turmeric (Curcumin)",
    "Omega-3 Fish Oil (EPA/DHA)",
    "Vitamin E (Tocopherol)",
    "Magnesium Glycinate",
    "Iron Bisglycinate",
  ])("finds the interactions recorded for the %s page", (name) => {
    expect(CATALOGUE.some((record) => record.name === name)).toBe(true);
    expect(
      interactionsWith(resolveSubstance(name, CATALOGUE), drugInteractions),
    ).not.toEqual([]);
  });
});

it("does not read a remedy's name as a drug class", () => {
  // "Sleep" is not the "Sleep Medications" of a row about zolpidem.
  expect(between("Sleep Support Complex", "Melatonin")).toEqual([]);
});

describe("isRecognized", () => {
  it.each([
    "sertraline",
    "Vitamin C",
    "statins",
    "Ginkgo 120mg",
    "Paracetamol",
  ])("knows %s", (name) => {
    expect(recognized(name)).toBe(true);
  });

  it.each(["asdf", "Notadrug", "ginko bilbao", "supplement", "5 mg", "x"])(
    "does not claim to know %s",
    (name) => {
      expect(recognized(name)).toBe(false);
    },
  );
});
