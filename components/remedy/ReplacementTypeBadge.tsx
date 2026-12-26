import { cn } from "@/lib/utils";
import { mappingLabel } from "@/lib/replacement-type";
import type { CombinationCaution } from "@/lib/types";

interface ReplacementTypeBadgeProps {
  /** Raw replacement type, e.g. "Alternative", "Complementary", "Supportive". */
  type?: string | null;
  /** When set, the badge warns instead of naming the Replacement Type. */
  caution?: CombinationCaution | null;
  className?: string;
}

/**
 * The claim-limiting label on a Remedy Mapping.
 *
 * The meaning is carried in `aria-label` as well as `title`. It used to be
 * `title`-only, which does not appear on touch, is not reachable by keyboard
 * and is announced inconsistently — so the sentence that turns "Supportive"
 * into "not a substitute for this medication" was mouse-only. EvidenceBadge
 * already did this correctly; this follows it.
 */
export function ReplacementTypeBadge({
  type,
  caution,
  className,
}: ReplacementTypeBadgeProps) {
  const meta = mappingLabel(type, caution);

  if (!meta) {
    return null;
  }

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-bold leading-5",
        meta.badgeClassName,
        className,
      )}
      title={meta.description}
      aria-label={`Relationship to the medication: ${meta.label}. ${meta.description}`}
    >
      {meta.label}
    </span>
  );
}
