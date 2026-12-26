/**
 * Drug Interaction Database Operations
 *
 * Provides database query functions for looking up drug-supplement interactions.
 *
 * IMPORTANT: This module is server-only and cannot be imported in client components.
 */

import "server-only";
import { prisma } from "./client";
import {
  interactionsBetween,
  interactionsWith,
  isRecognized,
  recordedSubstances,
  resolveSubstance,
  type SubstanceIdentity,
  type SubstanceRecord,
} from "@/lib/interactions/identity";
import {
  FORBIDDING_INTERACTIONS_QUERY,
  forbiddenRemedyGroupsFor,
  type PolicyIdentity,
} from "@/lib/remedy-matcher";

/** Severity ranking for sorting (most severe first) */
const SEVERITY_ORDER: Record<string, number> = {
  contraindicated: 0,
  severe: 1,
  moderate: 2,
  mild: 3,
};

function bySeverity(a: InteractionResult, b: InteractionResult): number {
  return (
    (SEVERITY_ORDER[a.severity] ?? 99) - (SEVERITY_ORDER[b.severity] ?? 99)
  );
}

/**
 * Resolve typed names against everything the catalogue and the recorded
 * interactions know. Both are small curated tables, read whole because the
 * names in them are prose no `contains` query can match reliably.
 */
async function identify(names: string[]): Promise<{
  identities: SubstanceIdentity[];
  rows: InteractionResult[];
}> {
  const [rows, drugs, remedies] = await Promise.all([
    prisma.drugInteraction.findMany(),
    prisma.pharmaceutical.findMany({
      select: {
        name: true,
        genericName: true,
        category: true,
        ingredients: true,
        description: true,
      },
    }),
    prisma.naturalRemedy.findMany({ select: { name: true } }),
  ]);
  const catalogue: SubstanceRecord[] = [
    ...drugs.map((drug) => ({ ...drug, kind: "drug" as const })),
    ...remedies.map((remedy) => ({ ...remedy, kind: "remedy" as const })),
    ...recordedSubstances(rows),
  ];
  return {
    identities: names.map((name) => resolveSubstance(name, catalogue)),
    rows,
  };
}

/**
 * Find all interactions recorded for one substance.
 *
 * @returns Interactions, most severe first, or null when we could not tell
 *   what the substance is. Null is not "none": nothing was looked up.
 */
export async function findInteractionsBySubstance(
  substanceName: string,
): Promise<InteractionResult[] | null> {
  const { identities, rows } = await identify([substanceName]);
  const [identity] = identities;
  if (!identity || !isRecognized(identity, rows)) return null;
  return interactionsWith(identity, rows).sort(bySeverity);
}

/** What a check over a list of substances established. */
export interface InteractionCheck {
  /** Interactions between any two of `checked`, most severe first. */
  interactions: InteractionResult[];
  /** The substances we could identify, as they were typed. */
  checked: string[];
  /**
   * The ones we could not. Nothing was looked up for these, so no caller may
   * report "none found" about them.
   */
  unrecognized: string[];
}

/** Check every pair in a list of substances. */
export async function checkMultipleInteractions(
  substances: string[],
): Promise<InteractionCheck> {
  if (substances.length === 0) {
    return { interactions: [], checked: [], unrecognized: [] };
  }

  const { identities, rows } = await identify(substances);
  const known = identities.map((identity) => isRecognized(identity, rows));
  return {
    interactions: interactionsBetween(identities, rows).sort(bySeverity),
    checked: substances.filter((_, i) => known[i]),
    unrecognized: substances.filter((_, i) => !known[i]),
  };
}

/** Type alias for interaction results from the database */
export type InteractionResult = {
  id: string;
  substanceA: string;
  substanceAType: string;
  substanceB: string;
  substanceBType: string;
  severity: string;
  description: string;
  mechanism: string | null;
  recommendation: string | null;
  evidence: string | null;
  sources: string[];
  createdAt: Date;
  updatedAt: Date;
};

/**
 * The remedy-side words of Drug Interactions recorded against a drug.
 *
 * The magnesium/ciprofloxacin rule lived in a seed comment and a test doing
 * exact string equality on "Ciprofloxacin" — so "Cipro", "Levofloxacin" and
 * every other fluoroquinolone escaped it, despite the test being titled after
 * the class. The DrugInteraction table already records the pair at class
 * level, curated, and until now the mapping path had never once consulted it.
 *
 * Mild interactions are not included: they inform, they do not forbid.
 */
export async function forbiddenRemedyTermsForDrug(
  drug: PolicyIdentity,
): Promise<string[][]> {
  const rows = await prisma.drugInteraction.findMany(
    FORBIDDING_INTERACTIONS_QUERY,
  );

  return forbiddenRemedyGroupsFor(drug, rows);
}
