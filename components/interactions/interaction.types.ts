import {
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  ShieldX,
  type LucideIcon,
} from "lucide-react";

/** Interaction data returned from the API */
export interface Interaction {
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
}

/** API response shape for the check endpoint */
export interface CheckResponse {
  interactions: Interaction[];
  /** The substances we could identify. */
  substancesChecked: string[];
  /** The ones we could not, and so did not check. */
  unrecognized: string[];
  pairsChecked: number;
  interactionsFound: number;
}

/** A check over the medication cabinet. */
export type CabinetCheck = Pick<CheckResponse, "interactions" | "unrecognized">;

/**
 * Severity configuration for visual styling.
 *
 * An interaction is printed as an auxiliary label: a solid sticker, one ramp
 * from pale orange to dark red, with ink that clears 4.5:1 on each. `icon`
 * carries the severity in shape as well as hue, because a reader scanning a
 * list on a phone reads the glyph before the label. The shapes separate the
 * three actions (never combine, take care, no action) while the text names
 * the degree.
 */
export interface SeverityPresentation {
  label: string;
  /** Fill and ink of the sticker. */
  stickerClassName: string;
  icon: LucideIcon;
  /**
   * True only for the four severities we actually understand. `false` means
   * the row carried a value this build has never seen, and the presentation
   * must say so rather than pick a degree on the reader's behalf.
   */
  known: boolean;
}

export const SEVERITY_CONFIG: Record<string, SeverityPresentation> = {
  contraindicated: {
    label: "Contraindicated",
    stickerClassName: "bg-severity-contraindicated text-white",
    icon: ShieldX,
    known: true,
  },
  severe: {
    label: "Severe",
    stickerClassName: "bg-severity-severe text-white",
    icon: ShieldAlert,
    known: true,
  },
  moderate: {
    label: "Moderate",
    stickerClassName: "bg-severity-moderate text-label-ink",
    icon: ShieldAlert,
    known: true,
  },
  mild: {
    label: "Mild",
    stickerClassName: "bg-severity-mild text-label-ink",
    icon: ShieldCheck,
    known: true,
  },
};

/**
 * What we show when the stored severity is not one we recognise.
 *
 * `severity` is a free-text column (`prisma/schema.prisma`), so a capitalised
 * "Severe", a "major" from an imported corpus, or a value added by a future
 * migration can all reach this component. The previous fallback was
 * `SEVERITY_CONFIG.mild` — an unrecognised row rendered as a green shield
 * reading "Mild", which is a stated all-clear for a risk nobody has assessed.
 *
 * This is the same rule the rest of the product already follows: only a
 * `known` result may be presented as a degree. An unknown one says it is
 * unknown. The dashed outline is deliberately unlike all four solid fills, so
 * it reads as "off the scale" rather than as a fifth point on it.
 */
export const UNKNOWN_SEVERITY: SeverityPresentation = {
  label: "Unknown severity",
  stickerClassName:
    "bg-card text-foreground outline-2 -outline-offset-2 outline-dashed outline-foreground",
  icon: ShieldQuestion,
  known: false,
};

/**
 * Resolve a stored severity to its presentation.
 *
 * Case and surrounding whitespace are normalised first, because "Severe" is a
 * recognised severity written differently — not an unknown one. Anything that
 * still does not match falls to {@link UNKNOWN_SEVERITY}.
 */
export function severityPresentation(severity: string): SeverityPresentation {
  const normalised = severity?.trim().toLowerCase() ?? "";
  return SEVERITY_CONFIG[normalised] ?? UNKNOWN_SEVERITY;
}

/** Evidence level labels */
export const EVIDENCE_LABELS: Record<string, string> = {
  established: "Established",
  theoretical: "Theoretical",
  case_report: "Case Report",
};
