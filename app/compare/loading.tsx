import { Skeleton } from "@/components/ui/skeleton";

export default function CompareLoading() {
  return (
    <div className="min-h-screen px-4 pt-24 pb-12 md:px-8">
      <div className="mx-auto max-w-7xl">
        <Skeleton className="mb-8 h-12 w-72 max-w-full" />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-96 rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  );
}
