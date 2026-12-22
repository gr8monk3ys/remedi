import { Skeleton } from "@/components/ui/skeleton";

/* One leaflet, like the page it stands in for. */
export default function RemedyDetailLoading() {
  return (
    <div className="min-h-screen px-4 pt-24 pb-16 md:px-8">
      <div className="mx-auto max-w-6xl">
        <Skeleton className="mb-6 h-8 w-20" />
        <Skeleton className="h-16 w-96 max-w-full" />
        <Skeleton className="mt-4 h-5 w-full max-w-xl" />
        <div className="mt-8 rounded-lg bg-card p-5 md:p-8">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="grid gap-3 border-t border-border py-6 first:border-t-0 md:grid-cols-[14rem_1fr] md:gap-10"
            >
              <Skeleton className="h-7 w-32" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-4/6" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
