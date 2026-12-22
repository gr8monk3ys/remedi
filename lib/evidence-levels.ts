/**
 * Evidence level presentation — the single source of truth.
 *
 * How strongly a remedy is supported is the core signal this product
 * communicates, so it must look the same everywhere. Previously the badge on a
 * remedy page, the compare table, the mobile swiper, AI reports and the about
 * page each carried their own palette, and "Moderate" rendered in the colour
 * another screen used for "Limited". Every surface now reads from here.
 *
 * Strength is a count, not a hue: zero to three filled bars in ink. Colour on
 * a remedy already means its Replacement Type, and a green "Strong evidence"
 * chip read as a second, louder "go" beside it.
 *
 * Lookups are case-insensitive: stored values are TitleCase ("Strong") but
 * user-contributed and AI-generated values are not guaranteed to be.
 */

export type EvidenceLevelKey =
  | "strong"
  | "moderate"
  | "limited"
  | "traditional";

export interface EvidenceLevelMeta {
  /** Human label, e.g. "Strong evidence". */
  label: string;
  /** Short label for dense surfaces (tables, swipers). */
  shortLabel: string;
  /** Plain-language explanation, used as tooltip and accessible description. */
  description: string;
  /** Filled bars out of three. Traditional use has none: no trials. */
  bars: 0 | 1 | 2 | 3;
}

export const EVIDENCE_LEVELS: Record<EvidenceLevelKey, EvidenceLevelMeta> = {
  strong: {
    label: "Strong evidence",
    shortLabel: "Strong",
    description:
      "Supported by multiple high-quality human studies or systematic reviews.",
    bars: 3,
  },
  moderate: {
    label: "Moderate evidence",
    shortLabel: "Moderate",
    description:
      "Some supporting human studies, but more research is needed to confirm.",
    bars: 2,
  },
  limited: {
    label: "Limited evidence",
    shortLabel: "Limited",
    description:
      "Preliminary or limited evidence only — interpret with caution.",
    bars: 1,
  },
  traditional: {
    label: "Traditional use",
    shortLabel: "Traditional",
    description:
      "Based on traditional or historical use rather than clinical trials.",
    bars: 0,
  },
};

/** Presentation for a level that is missing or not recognised. */
export const UNCLASSIFIED_EVIDENCE: EvidenceLevelMeta = {
  label: "Unclassified",
  shortLabel: "Unclassified",
  description:
    "Evidence strength for this remedy has not been classified. Talk to a healthcare professional before relying on it.",
  bars: 0,
};

/**
 * Resolve a stored evidence level to its presentation, case-insensitively.
 * Returns null for an absent level so callers can choose to render nothing.
 */
export function getEvidenceMeta(
  level?: string | null,
): EvidenceLevelMeta | null {
  if (!level || level.trim() === "") {
    return null;
  }

  const key = level.trim().toLowerCase();
  return EVIDENCE_LEVELS[key as EvidenceLevelKey] ?? UNCLASSIFIED_EVIDENCE;
}
