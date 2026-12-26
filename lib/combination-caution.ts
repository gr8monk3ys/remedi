/**
 * Whether a remedy acts on the same thing as the medication it was found for.
 *
 * Remedy Mappings are made by shared purpose, so the remedies listed for a
 * blood-pressure drug are, by construction, things that lower blood pressure.
 * Labelling one "Complementary — alongside your medication" invites someone to
 * stack two blood-pressure-lowering things, which is the hazard rather than a
 * complement. The same holds for blood sugar, bleeding, sedation, serotonin,
 * thyroid hormone and NSAID pain relievers.
 *
 * This is checked when a result is read, not when a mapping is written, so it
 * covers every row already in the database without a backfill.
 *
 * Drugs are recognised by class words and by generic-name stems (-pril,
 * -sartan, -olol, ...), because an OpenFDA record's category is often just
 * "HUMAN PRESCRIPTION DRUG LABEL" and the AI path has only the typed query.
 *
 * The drug side reads identity only — name, generic name, category,
 * description, ingredients — never its warnings, interactions or benefits.
 * Those describe other substances and other conditions ("Kidney protection in
 * diabetes" does not make Lisinopril a diabetes drug); see docs/adr/0001.
 */

import type { CombinationCaution } from "@/lib/types";

export interface CautionDrug {
  name: string;
  genericName?: string | null;
  category?: string | null;
  description?: string | null;
  ingredients?: readonly string[] | null;
}

export interface CautionRemedy {
  name: string;
  ingredients?: readonly string[] | null;
  benefits?: readonly string[] | null;
  /** The mapping's chips, e.g. "ACE inhibition". */
  matchingNutrients?: readonly string[] | null;
  precautions?: string | null;
}

interface EffectClass {
  /** Plain words for what both act on, as shown to the reader. */
  effect: string;
  /** Identifies a drug of this class from its identity text. */
  drug: RegExp;
  /**
   * Identifies a remedy that acts on the same thing, or a precaution that
   * warns about it or names medicines of this class.
   */
  remedy: RegExp;
  /** Read against precautions instead of `remedy`, where the two differ. */
  precaution?: RegExp;
  /** What a "precaution" caution names, where it differs from `effect`. */
  precautionEffect?: string;
}

/** NSAIDs by class words, named drugs and generic-name stems. */
const NSAID =
  "nsaid|non-?steroidal anti-inflammatory|aspirin|acetylsalicyl|naproxen|celecoxib|meloxicam|\\w{3,}profen\\b|\\w{2,}fenac\\b";

const EFFECT_CLASSES: readonly EffectClass[] = [
  {
    effect: "blood pressure",
    drug: /blood pressure|hypertensi|ace inhibitor|angiotensin|beta[- ]blocker|calcium channel blocker|diuretic|\w{3,}pril\b|\w{2,}sartan\b|\w{3,}olol\b|\w{3,}dipine\b|thiazide|furosemide|spironolactone|clonidine|hydralazine/,
    // "diuretic" and "calcium channel": a herbal diuretic beside a thiazide,
    // or magnesium's calcium-channel effect beside a calcium channel blocker,
    // is the drug's own mechanism twice. Not "diuretic-depleted": magnesium
    // that replaces what a diuretic washes out does not add to it.
    remedy:
      /blood pressure|hypotensi|antihypertensi|ace[- ]inhibit|vasodilat|heart medication|cardiac drug|diuretic(?![- ]depleted)|calcium channel/,
  },
  {
    effect: "blood sugar",
    drug: /diabet|blood sugar|blood glucose|glycemic|insulin|metformin|sulfonylurea|glp-1|\w{3,}gliptin\b|\w{3,}gliflozin\b|\w{3,}glutide\b|glipizide|glyburide|glimepiride|pioglitazone/,
    remedy:
      /blood sugar|blood glucose|glucose|insulin|glycemic|hypoglyc|diabet/,
  },
  {
    // NSAIDs count here too: their own labels warn of stomach bleeding, so a
    // remedy whose precautions warn about bleeding adds to it.
    effect: "bleeding",
    drug: new RegExp(
      `anticoagul|antiplatelet|blood thinner|heparin|warfarin|apixaban|rivaroxaban|dabigatran|clopidogrel|ticagrelor|prasugrel|${NSAID}`,
    ),
    remedy: /bleeding|blood[- ]thin|anticoagul|antiplatelet|platelet/,
  },
  {
    // Salicin is what aspirin was made from; COX inhibition is how NSAIDs
    // work. A remedy listed for both inflammation and pain relief is used the
    // way an NSAID is. "Anti-inflammatory" alone is not enough: nearly every
    // remedy mapped to an NSAID says it.
    effect: "pain and inflammation (NSAID-like)",
    drug: new RegExp(NSAID),
    remedy:
      /salicin|salicyl|aspirin|nsaid|cox-?[12]? inhibit|^(?=[\s\S]*anti-inflammatory)(?=[\s\S]*pain relie)/,
    precaution: /nsaid|aspirin|salicyl|anti-inflammatory drug/,
    precautionEffect: "NSAID pain relievers",
  },
  {
    effect: "sedation",
    drug: /sedative|hypnotic|benzodiazepine|insomnia|sleep aid|anxiolytic|barbiturat|\w{3,}azepam\b|\w{3,}azolam\b|zolpidem|eszopiclone|zaleplon|diphenhydramine|doxylamine/,
    remedy:
      /sedat|drows|sleep|insomnia|gaba|benzodiazepine|anxi|calm|relax|cns depress/,
  },
  {
    effect: "serotonin",
    drug: /ssri|snri|serotonin|antidepress|maoi|triptan|tramadol|sertraline|fluoxetine|paroxetine|citalopram|venlafaxine|duloxetine/,
    remedy: /serotonin|5-htp|tryptophan|ssri|antidepress|maoi|depress/,
  },
  {
    effect: "thyroid hormone",
    drug: /thyroid|levothyrox|liothyron/,
    remedy: /thyroid|iodine/,
  },
  {
    // Not "cholesterol support" in general: only remedies that are themselves
    // statin-like, or whose precautions name statins. CoQ10 lists "statin" in
    // its benefits because statins deplete it; that is not the same effect.
    effect: "cholesterol (statin-like)",
    drug: /\bstatins?\b|vastatin|hmg-coa/,
    remedy: /monacolin|red yeast/,
    precaution: /monacolin|red yeast|\bstatins?\b|hmg-coa/,
  },
];

/**
 * Whether these precautions warn about a medicine class search checks for:
 * the same reading `combinationCaution` gives them when it reports a
 * "precaution" caution. The remedy page reads precautions with it too, so a
 * remedy flagged in search never shows "No known drug interactions" on its
 * own page.
 */
export function precautionsWarnAboutMedicines(
  precautions: string | null | undefined,
): boolean {
  const text = lower([precautions]);
  return EFFECT_CLASSES.some((c) => (c.precaution ?? c.remedy).test(text));
}

function lower(parts: readonly (string | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ").toLowerCase();
}

/**
 * The caution a reader needs before combining this remedy with this drug, or
 * null when the remedy does not act on what the drug acts on.
 *
 * "same-effect" when the remedy's own properties (name, ingredients, benefits,
 * the mapping's chips) act on the same thing; "precaution" when only its
 * precautions warn about it, which may mean adding to the drug's effect or
 * working against it.
 */
export function combinationCaution(
  drug: CautionDrug,
  remedy: CautionRemedy,
): CombinationCaution | null {
  const drugText = lower([
    drug.name,
    drug.genericName,
    drug.category,
    drug.description,
    ...(drug.ingredients ?? []),
  ]);
  const properties = lower([
    remedy.name,
    ...(remedy.ingredients ?? []),
    ...(remedy.benefits ?? []),
    ...(remedy.matchingNutrients ?? []),
  ]);
  const precautions = lower([remedy.precautions]);

  const classes = EFFECT_CLASSES.filter((c) => c.drug.test(drugText));

  const sameEffect = classes.find((c) => c.remedy.test(properties));
  if (sameEffect) return { kind: "same-effect", effect: sameEffect.effect };

  const warned = classes.find((c) =>
    (c.precaution ?? c.remedy).test(precautions),
  );
  if (warned) {
    return {
      kind: "precaution",
      effect: warned.precautionEffect ?? warned.effect,
    };
  }

  return null;
}
