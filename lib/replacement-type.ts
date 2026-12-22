/**
 * What a Replacement Type is allowed to claim, in one place.
 *
 * A Replacement Type is the claim-limiting label on a Remedy Mapping:
 * Alternative, Complementary or Supportive. It is the single most important
 * thing on a search result, because without it a merely Supportive suggestion
 * reads as a candidate substitute for someone's prescription.
 *
 * The copy used to live as a private constant inside SearchResultCard, which
 * is why /compare could render a score with no label at all and nobody
 * noticed. It is a module now because two surfaces render it, and a third
 * (the remedy detail page) should.
 */

import type { ReplacementType } from "@/lib/types";

export interface ReplacementTypeMeta {
  /**
   * What the badge says. Deliberately not the stored value: the stored
   * "Alternative" reads as "use this instead of your prescription", which is
   * a claim this product never makes. The stored value, and every safety rule
   * keyed on it, is unchanged.
   */
  label: string;
  /** Plain-language meaning. Must reach the user, not only a mouse tooltip. */
  description: string;
  /**
   * The limit in a few words, printed on the sticker itself so nobody needs a
   * tooltip to learn what the label does not say.
   */
  limit: string;
  /**
   * The sticker: the label's own fill, printed in ink. These three fills are
   * the only hues the design spends on Remedy Mappings, so a chip, a result
   * card and the home page example all read from here.
   */
  badgeClassName: string;
}

export const REPLACEMENT_TYPE_META: Record<
  ReplacementType,
  ReplacementTypeMeta
> = {
  Alternative: {
    label: "Similar use",
    description:
      "Studied or traditionally used for a similar purpose. Not a replacement for this medication. Never stop or change a prescribed medication without talking to your doctor or pharmacist.",
    limit: "Not a replacement for your medication",
    badgeClassName: "bg-label-similar text-label-ink",
  },
  Complementary: {
    label: "Complementary",
    description:
      "Sometimes used alongside conventional treatment, never instead of it. Ask your doctor or pharmacist about interactions first.",
    limit: "Alongside your medication, never instead of it",
    badgeClassName: "bg-label-complementary text-label-ink",
  },
  Supportive: {
    label: "Supportive",
    description:
      "General supportive use only — not a substitute for this medication.",
    limit: "General support only",
    badgeClassName: "bg-label-supportive text-label-ink",
  },
};

/**
 * Resolve a stored value to its meta.
 *
 * Returns `null` rather than guessing. A caller that gets `null` must not
 * render a relevance score either — an unlabelled score is the presentation
 * this vocabulary exists to prevent.
 */
export function replacementTypeMeta(
  value: string | null | undefined,
): ReplacementTypeMeta | null {
  if (!value) return null;
  return REPLACEMENT_TYPE_META[value as ReplacementType] ?? null;
}
