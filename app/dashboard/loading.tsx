import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="space-y-8">
      <Skeleton className="h-12 w-64 max-w-full sm:h-14" />
      <Skeleton className="h-14 w-full max-w-3xl" />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="rounded-lg bg-card p-5">
          <Skeleton className="h-7 w-40" />
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="mt-4 h-5 w-full" />
          ))}
        </div>
        <div className="space-y-6">
          <Skeleton className="h-32 rounded-lg" />
          <Skeleton className="h-48 rounded-lg" />
        </div>
      </div>
    </div>
  );
}
