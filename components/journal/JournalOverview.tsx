"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { JournalEntryCard } from "./JournalEntryCard";
import { JournalEntryForm } from "./JournalEntryForm";
import { useState } from "react";
import { UpgradeModal } from "@/components/upgrade/UpgradeModal";
import { getPlanLimits, type PlanType } from "@/lib/stripe-config";

interface TrackedRemedy {
  remedyId: string;
  remedyName: string;
}

interface JournalEntry {
  id: string;
  remedyId: string;
  remedyName: string;
  date: Date;
  rating: number;
  symptoms: string[];
  sideEffects: string[];
  dosageTaken: string | null;
  notes: string | null;
  mood: number | null;
  energyLevel: number | null;
  sleepQuality: number | null;
}

interface JournalOverviewProps {
  trackedRemedies: TrackedRemedy[];
  recentEntries: JournalEntry[];
  totalEntries: number;
  /** The reader's plan. Writing entries needs `canTrackJournal`; the API refuses it otherwise. */
  plan: PlanType;
}

export function JournalOverview({
  trackedRemedies,
  recentEntries,
  totalEntries,
  plan,
}: JournalOverviewProps): React.JSX.Element {
  const canAddEntries = getPlanLimits(plan).canTrackJournal;
  const [showForm, setShowForm] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [entries, setEntries] = useState(recentEntries);
  const [entryCount, setEntryCount] = useState(totalEntries);
  const [tracked, setTracked] = useState(trackedRemedies);

  function handleNewEntry(entry: Record<string, unknown>): void {
    const parsed: JournalEntry = {
      id: String(entry.id ?? ""),
      remedyId: String(entry.remedyId ?? ""),
      remedyName: String(entry.remedyName ?? ""),
      date:
        entry.date instanceof Date
          ? entry.date
          : typeof entry.date === "string"
            ? new Date(entry.date)
            : new Date(),
      rating: Number(entry.rating ?? 0),
      symptoms: Array.isArray(entry.symptoms)
        ? entry.symptoms.filter((s) => typeof s === "string")
        : [],
      sideEffects: Array.isArray(entry.sideEffects)
        ? entry.sideEffects.filter((s) => typeof s === "string")
        : [],
      dosageTaken:
        typeof entry.dosageTaken === "string" ? entry.dosageTaken : null,
      notes: typeof entry.notes === "string" ? entry.notes : null,
      mood: typeof entry.mood === "number" ? entry.mood : null,
      energyLevel:
        typeof entry.energyLevel === "number" ? entry.energyLevel : null,
      sleepQuality:
        typeof entry.sleepQuality === "number" ? entry.sleepQuality : null,
    };
    setEntries([parsed, ...entries]);
    setEntryCount((count) => count + 1);
    if (!tracked.some((remedy) => remedy.remedyId === parsed.remedyId)) {
      setTracked([
        { remedyId: parsed.remedyId, remedyName: parsed.remedyName },
        ...tracked,
      ]);
    }
    setShowForm(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {canAddEntries ? (
          <Button type="button" size="lg" onClick={() => setShowForm(true)}>
            New Entry
          </Button>
        ) : (
          <>
            <Button
              type="button"
              size="lg"
              onClick={() => setShowUpgrade(true)}
            >
              Upgrade to add entries
            </Button>
            <p className="text-base">
              New journal entries are part of the Basic plan.
            </p>
          </>
        )}
        <p className="text-lg">
          <span className="font-bold">{entryCount}</span>{" "}
          {entryCount === 1 ? "entry" : "entries"} on{" "}
          <span className="font-bold">{tracked.length}</span>{" "}
          {tracked.length === 1 ? "remedy" : "remedies"}
        </p>
      </div>

      {/* Tracked Remedies */}
      {tracked.length > 0 && (
        <div className="rounded-lg bg-card p-6">
          <h2 className="text-2xl font-extrabold leading-tight mb-4">
            Tracked Remedies
          </h2>
          <div className="flex flex-wrap gap-2">
            {tracked.map((remedy) => (
              <Link
                key={remedy.remedyId}
                href={`/dashboard/journal/${remedy.remedyId}`}
                className="rounded-sm bg-secondary px-3 py-1.5 text-base font-bold transition-colors hover:bg-accent"
              >
                {remedy.remedyName}
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Recent Entries */}
      <div className="rounded-lg bg-card p-6">
        <h2 className="text-2xl font-extrabold leading-tight mb-4">
          Recent Entries
        </h2>
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">
            No journal entries yet. Start tracking your remedies to see patterns
            over time.
          </p>
        ) : (
          <div>
            {entries.map((entry) => (
              <JournalEntryCard key={entry.id} entry={entry} />
            ))}
          </div>
        )}
      </div>

      <UpgradeModal
        isOpen={showUpgrade}
        onClose={() => setShowUpgrade(false)}
        triggerReason="feature"
        currentPlan={plan}
        featureName="Remedy Journal"
      />

      {/* New Entry Form */}
      {canAddEntries && showForm && (
        <JournalEntryForm
          onSubmit={handleNewEntry}
          onClose={() => setShowForm(false)}
        />
      )}
    </div>
  );
}
