"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

const SearchComponent = dynamic(
  () =>
    import("@/components/ui/search").then((mod) => ({
      default: mod.SearchComponent,
    })),
  {
    loading: () => (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full rounded-lg" />
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-8 w-20 rounded-sm" />
          ))}
        </div>
      </div>
    ),
    ssr: false,
  },
);

export function SearchSection() {
  return <SearchComponent />;
}
