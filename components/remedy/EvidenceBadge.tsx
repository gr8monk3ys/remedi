import { cn } from "@/lib/utils";
import { getEvidenceMeta, UNCLASSIFIED_EVIDENCE } from "@/lib/evidence-levels";

interface EvidenceBadgeProps {
  /** Raw evidence level, e.g. "Strong", "Moderate", "Limited", "Traditional". */
  level?: string | null;
  className?: string;
  /** Show the plain-language explanation beneath the badge. */
  showDescription?: boolean;
}

/** Zero to three filled bars. Decorative: the label beside it says the same. */
export function EvidenceBars({ bars }: { bars: number }): React.ReactElement {
  return (
    <span aria-hidden="true" className="inline-flex items-end gap-0.5">
      {[1, 2, 3].map((step) => (
        <span
          key={step}
          className={cn(
            "w-1.5 rounded-[1px] border border-current",
            step === 1 && "h-1.5",
            step === 2 && "h-2.5",
            step === 3 && "h-3.5",
            step <= bars && "bg-current",
          )}
        />
      ))}
    </span>
  );
}

/**
 * Maps a stored evidence level to a labelled strength meter with a plain
 * explanation. Surfacing this prominently lets users judge how well-supported a
 * remedy is rather than treating every suggestion as equally proven.
 */
export function EvidenceBadge({
  level,
  className,
  showDescription = false,
}: EvidenceBadgeProps) {
  const meta = getEvidenceMeta(level);

  if (!meta) {
    return null;
  }

  // For a level we don't recognise, show what the data actually says rather
  // than a generic "Unclassified" — the raw value is more informative.
  const isRecognised = meta !== UNCLASSIFIED_EVIDENCE;
  const displayLabel = isRecognised ? meta.label : (level as string);

  const badge = (
    <span
      className={cn(
        "evidence-badge inline-flex items-center gap-1.5 text-sm font-semibold",
        className,
      )}
      title={meta.description}
      aria-label={`Evidence level: ${displayLabel}. ${meta.description}`}
    >
      <EvidenceBars bars={meta.bars} />
      {displayLabel}
    </span>
  );

  if (!showDescription) {
    return badge;
  }

  return (
    <span className="flex flex-col gap-1">
      {badge}
      <span className="text-xs text-muted-foreground">{meta.description}</span>
    </span>
  );
}
