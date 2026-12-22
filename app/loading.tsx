import { Skeleton } from "@/components/ui/skeleton";

/*
 * The fallback for every route without its own, the dashboard's layout
 * included, so it is a plain heading and panel, not a copy of the home page.
 */
export default function Loading() {
  return (
    <main className="px-4 pt-14 md:px-8">
      <div className="mx-auto max-w-6xl pt-12 pb-20 md:pt-16">
        <Skeleton className="h-12 w-80 max-w-full md:h-16" />
        <Skeleton className="mt-4 h-5 w-full max-w-xl" />
        <Skeleton className="mt-10 h-72 rounded-lg" />
      </div>
    </main>
  );
}
