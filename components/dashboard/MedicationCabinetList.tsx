"use client";

import { useRef, useState } from "react";
import {
  Plus,
  Trash2,
  AlertTriangle,
  Pill,
  Leaf,
  FlaskConical,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "@/lib/api/client";
import {
  readCabinetInteractions,
  type InteractionOutcome,
} from "@/lib/interactions/read";
import type { CabinetCheck } from "@/components/interactions/interaction.types";
import { InteractionUnavailable } from "@/components/interactions/InteractionUnavailable";
import { UnrecognizedSubstances } from "@/components/interactions/UnrecognizedSubstances";
import { cn } from "@/lib/utils";
import { MedicationForm } from "./MedicationForm";

interface Medication {
  id: string;
  name: string;
  type: string;
  dosage: string | null;
  frequency: string | null;
  startDate: string | null;
  notes: string | null;
  isActive: boolean;
}

interface MedicationCabinetListProps {
  initialMedications: Medication[];
}

const TYPE_ICONS: Record<string, typeof Pill> = {
  pharmaceutical: Pill,
  supplement: FlaskConical,
  natural_remedy: Leaf,
};

const TYPE_LABELS: Record<string, string> = {
  pharmaceutical: "Pharmaceutical",
  supplement: "Supplement",
  natural_remedy: "Natural Remedy",
};

const FREQ_LABELS: Record<string, string> = {
  daily: "Daily",
  twice_daily: "Twice daily",
  as_needed: "As needed",
  weekly: "Weekly",
};

export function MedicationCabinetList({
  initialMedications,
}: MedicationCabinetListProps): React.JSX.Element {
  const [medications, setMedications] =
    useState<Medication[]>(initialMedications);
  const [showForm, setShowForm] = useState(false);
  const [interactionOutcome, setInteractionOutcome] =
    useState<InteractionOutcome<CabinetCheck> | null>(null);
  const [loadingInteractions, setLoadingInteractions] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  // Bumped whenever the cabinet changes. A check result belongs to the list it
  // was run against: once that list changes, an all-clear no longer covers
  // what is on screen, and a response still in flight must not land.
  const cabinetVersion = useRef(0);

  function invalidateInteractionCheck(): void {
    cabinetVersion.current += 1;
    setInteractionOutcome(null);
    setLoadingInteractions(false);
  }

  async function handleAdd(data: Record<string, unknown>): Promise<void> {
    try {
      const result = await apiClient.post<{ medication: Medication }>(
        "/api/medication-cabinet",
        data,
      );
      setMedications((prev) => [...prev, result.medication]);
      invalidateInteractionCheck();
      setShowForm(false);
    } catch {
      toast.error("Could not add that medication. Please try again.");
    }
  }

  async function handleDelete(id: string): Promise<void> {
    setDeletingId(id);
    try {
      await apiClient.delete(
        `/api/medication-cabinet?id=${encodeURIComponent(id)}`,
      );
      setMedications((prev) => prev.filter((m) => m.id !== id));
      invalidateInteractionCheck();
    } catch {
      toast.error("Could not remove that medication. Please try again.");
    } finally {
      setDeletingId(null);
    }
  }

  async function checkInteractions(): Promise<void> {
    const version = cabinetVersion.current;
    setLoadingInteractions(true);
    const outcome = await readCabinetInteractions();
    if (version !== cabinetVersion.current) return;
    setInteractionOutcome(outcome);
    setLoadingInteractions(false);
  }

  const activeMeds = medications.filter((m) => m.isActive);
  const check =
    interactionOutcome?.kind === "known" ? interactionOutcome.data : null;

  return (
    <div className="rounded-lg bg-card p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-extrabold leading-tight">
          Medication Cabinet
        </h2>
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Medication
        </button>
      </div>

      {/* Interaction Alerts */}
      {interactionOutcome?.kind === "unknown" && (
        <InteractionUnavailable
          reason={interactionOutcome.reason}
          message={interactionOutcome.message}
          retryAfter={interactionOutcome.retryAfter}
          subject="your medication cabinet"
        />
      )}

      {check && <UnrecognizedSubstances names={check.unrecognized} />}

      {check?.interactions.length === 0 &&
        activeMeds.length - check.unrecognized.length >= 2 && (
          <p className="text-sm text-muted-foreground">
            No known interactions were found between your{" "}
            {check.unrecognized.length > 0 && "other "}active medications in our
            database. This does not guarantee there are none -- always consult
            your healthcare provider.
          </p>
        )}

      {check && check.interactions.length > 0 && (
        <div className="rounded-lg border border-transparent bg-severity-severe p-4 space-y-3">
          <div className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="w-5 h-5" />
            <span className="font-semibold">Interaction Alerts</span>
          </div>
          {check.interactions.map((interaction) => (
            <div key={interaction.id} className="text-sm text-destructive pl-7">
              <span className="font-medium">
                {interaction.substanceA} + {interaction.substanceB}
              </span>{" "}
              ({interaction.severity}): {interaction.description}
            </div>
          ))}
        </div>
      )}

      {/* Check Interactions Button */}
      {activeMeds.length >= 2 && (
        <button
          type="button"
          onClick={checkInteractions}
          disabled={loadingInteractions}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium hover:bg-muted/50 transition-colors"
        >
          {loadingInteractions ? (
            <span className="inline-flex shrink-0 animate-spin">
              <Loader2 className="w-4 h-4" />
            </span>
          ) : (
            <AlertTriangle className="w-4 h-4" />
          )}
          Check Interactions
        </button>
      )}

      {/* Medication List */}
      {medications.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">
          No medications added yet. Add your current medications to get
          interaction alerts.
        </p>
      ) : (
        <div className="space-y-3">
          {medications.map((med) => {
            const Icon = TYPE_ICONS[med.type] ?? Pill;
            return (
              <div
                key={med.id}
                className={cn(
                  "flex items-center gap-4 p-4 rounded-lg bg-card",
                  !med.isActive && "opacity-60",
                )}
              >
                <Icon
                  aria-hidden="true"
                  className="w-5 h-5 flex-shrink-0 text-muted-foreground"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="condensed text-xl font-bold leading-none truncate">
                      {med.name}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-sm bg-muted text-muted-foreground">
                      {TYPE_LABELS[med.type] ?? med.type}
                    </span>
                    {!med.isActive && (
                      <span className="text-xs px-2 py-0.5 rounded-sm bg-muted text-muted-foreground">
                        Inactive
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-muted-foreground mt-0.5">
                    {med.dosage && <span>{med.dosage}</span>}
                    {med.dosage && med.frequency && <span>, </span>}
                    {med.frequency && (
                      <span>{FREQ_LABELS[med.frequency] ?? med.frequency}</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(med.id)}
                  disabled={deletingId === med.id}
                  aria-label={`Remove ${med.name}`}
                  className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-destructive transition-colors"
                >
                  {deletingId === med.id ? (
                    <span className="inline-flex shrink-0 animate-spin">
                      <Loader2 className="w-4 h-4" />
                    </span>
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Medication Dialog */}
      {showForm && (
        <MedicationForm
          onSubmit={handleAdd}
          onClose={() => setShowForm(false)}
        />
      )}
    </div>
  );
}
