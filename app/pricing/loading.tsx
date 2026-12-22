import { Skeleton } from "@/components/ui/skeleton";

export default function PricingLoading() {
  return (
    <main className="px-4 pt-14 md:px-8">
      <div className="mx-auto max-w-6xl">
        <section className="pt-12 pb-10 md:pt-16">
          <Skeleton className="h-12 w-96 max-w-full md:h-16" />
          <Skeleton className="mt-4 h-6 w-full max-w-xl" />
        </section>
        <section className="pb-20">
          <Skeleton className="mb-6 h-11 w-56" />
          <div className="grid gap-4 md:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="rounded-lg bg-card p-6">
                <Skeleton className="h-8 w-32" />
                <Skeleton className="mt-5 h-12 w-28" />
                <Skeleton className="mt-6 h-11 w-full" />
                {[1, 2, 3, 4, 5].map((j) => (
                  <Skeleton key={j} className="mt-3 h-4 w-full" />
                ))}
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
