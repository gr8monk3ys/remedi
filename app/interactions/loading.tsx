import { Skeleton } from "@/components/ui/skeleton";

export default function InteractionsLoading() {
  return (
    <div className="px-4 pt-14 md:px-8">
      <div className="mx-auto max-w-3xl pt-12 pb-16">
        <Skeleton className="h-12 w-80 max-w-full" />
        <Skeleton className="mt-4 mb-8 h-5 w-full max-w-xl" />
        <div className="rounded-lg bg-card p-5">
          <Skeleton className="h-6 w-56 max-w-full" />
          <Skeleton className="mt-5 h-11 w-full" />
          <Skeleton className="mt-4 h-11 w-48" />
        </div>
      </div>
    </div>
  );
}
