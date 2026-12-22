import { Suspense } from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PLANS, parsePlanType } from "@/lib/stripe";
import {
  ActivityFeed,
  ActivityFeedSkeleton,
} from "@/components/dashboard/ActivityFeed";
import { UsageProgressList } from "@/components/dashboard/UsageProgress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getTodayUsage } from "@/lib/analytics/usage-tracker";
import type { ActivityItem, UsageData } from "@/types/dashboard";
import type { Metadata } from "next";
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Overview",
  description: "Search, see your recent activity, and check what you take.",
};

/**
 * Dashboard Overview Page
 *
 * A search box, recent activity, what they take, and plan usage.
 */
export default async function DashboardPage() {
  const user = await getCurrentUser();

  if (!user) {
    return null;
  }

  return (
    <div className="space-y-8">
      <h1 className="text-5xl font-extrabold leading-none sm:text-6xl">
        Welcome back, {user.name?.split(" ")[0] || "there"}
      </h1>

      {/* The next search is what people open this page for, so it is first.
          A plain GET form: the home page runs whatever is in ?q=. */}
      <form action="/" role="search" className="flex max-w-3xl gap-2">
        <Input
          name="q"
          type="search"
          required
          minLength={2}
          autoComplete="off"
          aria-label="Search a drug or remedy"
          placeholder="Search a drug or remedy…"
          className="h-14 border-foreground text-lg"
        />
        <Button type="submit" className="h-14 px-6 text-lg">
          Search
        </Button>
      </form>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Suspense fallback={<ActivityFeedSkeleton />}>
          <RecentActivity userId={user.id} />
        </Suspense>

        <div className="space-y-6">
          <Suspense
            fallback={
              <div className="h-32 animate-pulse rounded-lg bg-secondary" />
            }
          >
            <WhatYouTake userId={user.id} />
          </Suspense>
          <Suspense
            fallback={
              <div className="h-48 animate-pulse rounded-lg bg-secondary" />
            }
          >
            <UsageStats userId={user.id} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

/**
 * The Medication Cabinet by name, with the two things to do about it.
 */
async function WhatYouTake({ userId }: { userId: string }) {
  const medications = await prisma.medicationCabinet.findMany({
    where: { userId, isActive: true },
    orderBy: { createdAt: "desc" },
    take: 8,
    select: { id: true, name: true },
  });

  return (
    <section className="rounded-lg bg-card p-5">
      <h2 className="text-2xl font-extrabold leading-none">What you take</h2>
      {medications.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {medications.map(({ id, name }) => (
            <li
              key={id}
              className="rounded-sm bg-secondary px-2.5 py-1 text-base font-bold"
            >
              {name}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm">
          Nothing in your medication cabinet yet. Add what you take to keep it
          in one place.
        </p>
      )}
      <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm font-bold text-primary">
        <Link
          href="/dashboard/health-profile"
          className="underline underline-offset-4"
        >
          {medications.length > 0 ? "Edit your list" : "Add a medication"}
        </Link>
        <Link href="/interactions" className="underline underline-offset-4">
          Check interactions
        </Link>
      </p>
    </section>
  );
}

/**
 * Recent Activity Component
 */
async function RecentActivity({ userId }: { userId: string }) {
  // Fetch recent activities
  const [searches, favorites, reviews] = await Promise.all([
    prisma.searchHistory.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, query: true, resultsCount: true, createdAt: true },
    }),
    prisma.favorite.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, remedyName: true, createdAt: true },
    }),
    prisma.remedyReview.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, remedyName: true, rating: true, createdAt: true },
    }),
  ]);

  // Combine and sort activities
  const activities: ActivityItem[] = [
    ...searches.map(
      (s: {
        id: string;
        query: string;
        resultsCount: number;
        createdAt: Date;
      }) => ({
        id: `search-${s.id}`,
        type: "search" as const,
        title: `Searched for "${s.query}"`,
        description: `${s.resultsCount} results found`,
        timestamp: s.createdAt,
      }),
    ),
    ...favorites.map(
      (f: { id: string; remedyName: string; createdAt: Date }) => ({
        id: `favorite-${f.id}`,
        type: "favorite_add" as const,
        title: `Saved ${f.remedyName}`,
        description: "Added to favorites",
        timestamp: f.createdAt,
      }),
    ),
    ...reviews.map(
      (r: {
        id: string;
        remedyName: string;
        rating: number;
        createdAt: Date;
      }) => ({
        id: `review-${r.id}`,
        type: "review" as const,
        title: `Reviewed ${r.remedyName}`,
        description: `Rated ${r.rating} stars`,
        timestamp: r.createdAt,
      }),
    ),
  ]
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
    .slice(0, 10);

  return <ActivityFeed activities={activities} maxItems={10} />;
}

/**
 * Usage Stats Component
 */
async function UsageStats({ userId }: { userId: string }) {
  // Get subscription and usage data
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: { plan: true },
  });

  const currentPlan = parsePlanType(subscription?.plan);
  const planDetails = PLANS[currentPlan];

  // Get current usage
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [searchesToday, favoritesCount, todayUsage] = await Promise.all([
    prisma.searchHistory.count({
      where: {
        userId,
        createdAt: { gte: startOfDay },
      },
    }),
    prisma.favorite.count({
      where: { userId },
    }),
    getTodayUsage(userId),
  ]);

  const usages: UsageData[] = [
    {
      label: "Daily Searches",
      current: searchesToday,
      limit: planDetails.limits.searchesPerDay,
    },
    {
      label: "Saved Favorites",
      current: favoritesCount,
      limit: planDetails.limits.favorites,
    },
    {
      label: "AI Searches",
      current: todayUsage.aiSearches,
      limit: planDetails.limits.aiSearches,
    },
  ];

  return <UsageProgressList usages={usages} title="Your plan so far" />;
}
