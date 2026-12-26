import { cn, formatNumber } from "@/lib/utils";
import type { UsageData } from "@/types/dashboard";

interface UsageProgressProps {
  usage: UsageData;
  showPercentage?: boolean;
  className?: string;
  size?: "sm" | "md" | "lg";
}

/**
 * Usage Progress Component
 *
 * Displays usage data with a progress bar.
 */
export function UsageProgress({
  usage,
  showPercentage = true,
  className,
  size = "md",
}: UsageProgressProps) {
  const { current, limit, label, unit } = usage;

  // -1 is unlimited; 0 means the feature is not on this plan, which is not
  // a spent allowance (and 0 / 0 is NaN).
  const isUnlimited = limit === -1;
  const notOnPlan = limit === 0;
  const isMetered = !isUnlimited && !notOnPlan;
  const percentage = isUnlimited
    ? 100
    : notOnPlan
      ? 0
      : Math.min((current / limit) * 100, 100);
  const isNearLimit = isMetered && percentage >= 80;
  const isAtLimit = isMetered && percentage >= 100;
  const summary = isUnlimited
    ? "Unlimited"
    : notOnPlan
      ? "Not on your plan"
      : `${current} of ${limit}`;

  const barHeight = {
    sm: "h-1.5",
    md: "h-2",
    lg: "h-3",
  }[size];

  const getBarColor = (): string => {
    // A full amber bar reads as "used up"; unlimited is a quiet tint instead.
    if (isUnlimited) return "bg-success/30";
    if (isAtLimit) return "bg-destructive";
    if (isNearLimit) return "bg-warning";
    return "bg-primary";
  };

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold">{label}</span>
        <span className="tabular text-sm">
          {!isMetered ? (
            summary
          ) : (
            <>
              {formatNumber(current)} / {formatNumber(limit)}
              {unit && ` ${unit}`}
              {showPercentage && (
                <span className="ml-2 text-xs">
                  ({Math.round(percentage)}%)
                </span>
              )}
            </>
          )}
        </span>
      </div>

      <div
        className={cn("w-full bg-muted rounded-sm overflow-hidden", barHeight)}
        role="progressbar"
        aria-valuenow={isMetered ? current : percentage}
        aria-valuemin={0}
        aria-valuemax={isMetered ? limit : 100}
        aria-label={`${label}: ${summary}`}
      >
        <div
          className={cn(
            "h-full w-full origin-left rounded-sm transition-transform duration-500 ease-out",
            getBarColor(),
          )}
          style={{ transform: `scaleX(${percentage / 100})` }}
        />
      </div>

      {isAtLimit && (
        <p className="text-xs text-destructive">
          You have reached your limit. Upgrade to continue.
        </p>
      )}
    </div>
  );
}

/**
 * Multiple usage progress bars
 */
interface UsageProgressListProps {
  usages: UsageData[];
  title?: string;
  className?: string;
}

export function UsageProgressList({
  usages,
  title,
  className,
}: UsageProgressListProps) {
  return (
    <div className={cn("rounded-lg bg-card p-5", className)}>
      {title && (
        <h2 className="mb-4 text-2xl font-extrabold leading-none">{title}</h2>
      )}
      <div className="space-y-4">
        {usages.map((usage, index) => (
          <UsageProgress key={index} usage={usage} />
        ))}
      </div>
    </div>
  );
}

/**
 * Skeleton loader for usage progress
 */
export function UsageProgressSkeleton() {
  return (
    <div className="space-y-2 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-4 w-24 bg-muted rounded" />
        <div className="h-4 w-16 bg-muted rounded" />
      </div>
      <div className="h-2 w-full bg-muted rounded-sm" />
    </div>
  );
}
