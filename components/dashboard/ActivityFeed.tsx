import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import type { ActivityItem } from "@/types/dashboard";

interface ActivityFeedProps {
  activities: ActivityItem[];
  isLoading?: boolean;
  maxItems?: number;
  className?: string;
}

/**
 * Activity Feed Component
 *
 * Displays a list of recent user activities.
 */
export function ActivityFeed({
  activities,
  isLoading = false,
  maxItems = 5,
  className,
}: ActivityFeedProps) {
  const displayedActivities = activities.slice(0, maxItems);

  if (isLoading) {
    return <ActivityFeedSkeleton count={maxItems} className={className} />;
  }

  if (activities.length === 0) {
    return (
      <div className={cn("rounded-lg bg-card p-5", className)}>
        <h2 className="mb-3 text-2xl font-extrabold leading-none">
          Recent Activity
        </h2>
        <p>No recent activity</p>
        <p className="text-sm text-muted-foreground">
          Start searching to see your activity here
        </p>
      </div>
    );
  }

  return (
    <div className={cn("rounded-lg bg-card p-5", className)}>
      <h2 className="mb-3 text-2xl font-extrabold leading-none">
        Recent Activity
      </h2>

      <ul className="divide-y divide-border">
        {displayedActivities.map((activity) => (
          <li
            key={activity.id}
            className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5"
          >
            <div className="min-w-0">
              <p className="truncate text-base font-semibold">
                {activity.title}
              </p>
              {activity.description && (
                <p className="truncate text-sm text-muted-foreground">
                  {activity.description}
                </p>
              )}
            </div>
            <time
              className="shrink-0 text-sm text-muted-foreground"
              dateTime={activity.timestamp.toISOString()}
            >
              {formatDistanceToNow(activity.timestamp, { addSuffix: true })}
            </time>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Skeleton loader for activity feed
 */
export function ActivityFeedSkeleton({
  count = 5,
  className,
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={cn("rounded-lg bg-card p-5", className)}>
      <div className="mb-4 h-3 w-32 animate-pulse rounded bg-muted" />

      <div className="space-y-1">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="flex items-start gap-3 p-3 animate-pulse">
            <div className="h-8 w-8 bg-muted rounded-lg flex-shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 bg-muted rounded" />
              <div className="h-3 w-1/2 bg-muted rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
