import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getTrackedRemedies, getJournalEntries } from "@/lib/db";
import { JournalOverview } from "@/components/journal/JournalOverview";
import { getTrialStatus } from "@/lib/trial";

export const metadata = {
  title: "Remedy Journal",
  description: "Track your remedy effectiveness over time",
};

export default async function JournalPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  // The same plan the journal API checks before it accepts an entry.
  const [trackedRemedies, recentEntries, trial] = await Promise.all([
    getTrackedRemedies(user.id),
    getJournalEntries(user.id, { page: 1, pageSize: 10 }),
    getTrialStatus(user.id),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-extrabold leading-none sm:text-5xl">
          Remedy Journal
        </h1>
        <p className="text-muted-foreground mt-1">
          Track how remedies work for you over time
        </p>
      </div>

      <JournalOverview
        trackedRemedies={trackedRemedies}
        recentEntries={recentEntries.entries}
        totalEntries={recentEntries.total}
        plan={trial.plan}
      />
    </div>
  );
}
