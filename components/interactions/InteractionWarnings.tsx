"use client";

import { useEffect, useId, useState } from "react";
import { LeafletSection } from "@/components/remedy/LeafletSection";
import { cn } from "@/lib/utils";
import { precautionsWarnAboutMedicines } from "@/lib/combination-caution";
import {
  readInteractionsFor,
  type InteractionOutcome,
} from "@/lib/interactions/read";
import {
  SEVERITY_CONFIG,
  severityPresentation,
  EVIDENCE_LABELS,
  type Interaction,
} from "./interaction.types";
import { InteractionUnavailable } from "./InteractionUnavailable";

interface InteractionWarningsProps {
  remedyName: string;
  /** The remedy's own precautions, read when the interaction table is empty. */
  precautions?: string;
}

/**
 * The sentences of a remedy's precautions that warn about medicines.
 *
 * Hibiscus's precautions say "May interact with blood pressure and diabetes
 * medications" while the interaction table holds no row for it, and this box
 * used to answer "No known drug interactions found" right underneath. An empty
 * table is not an all-clear when the remedy's own label names one.
 *
 * A sentence counts if it names medicines, or if search would flag it beside
 * a medication (`precautionsWarnAboutMedicines`): White Willow Bark's "May
 * increase bleeding" names no medicine, yet search warns about it beside an
 * NSAID, so the page must too.
 */
function precautionWarnings(precautions: string | undefined): string[] {
  return (precautions ?? "")
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(
      (sentence) =>
        /interact|medication|medicine|\bdrugs?\b|blood thinner|sedative|antidepressant|effectiveness/i.test(
          sentence,
        ) || precautionsWarnAboutMedicines(sentence),
    );
}

function WarningItem({
  interaction,
  remedyName,
}: {
  interaction: Interaction;
  remedyName: string;
}): React.ReactElement {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const config = severityPresentation(interaction.severity);

  // The remedy's side of the row, told by type: the row's wording ("Garlic
  // Supplements") and the page's ("Garlic (Allium sativum)") need not match.
  const [recordedAs, otherSubstance] =
    interaction.substanceBType === "natural_remedy" &&
    interaction.substanceAType !== "natural_remedy"
      ? [interaction.substanceB, interaction.substanceA]
      : [interaction.substanceA, interaction.substanceB];

  return (
    <li className="overflow-hidden rounded-sm border-2 border-border">
      <div
        className={cn("flex items-center gap-2 p-3", config.stickerClassName)}
      >
        <config.icon aria-hidden="true" className="h-5 w-5 shrink-0" />
        <p className="min-w-0 flex-1 text-lg font-bold leading-tight">
          {otherSubstance}
        </p>
        <span className="shrink-0 text-sm font-bold">{config.label}</span>
      </div>
      <div className="p-3">
        {recordedAs !== remedyName && (
          <p className="mb-1 text-sm font-semibold">
            Recorded for {recordedAs}
          </p>
        )}
        <p className={cn("text-sm", !expanded && "line-clamp-2")}>
          {interaction.description}
        </p>
        <button
          type="button"
          className="mt-2 inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-2"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          aria-controls={expanded ? detailsId : undefined}
          aria-label={expanded ? "Collapse details" : "Expand details"}
        >
          {expanded ? "Hide details" : "Why, and what to do"}
        </button>

        {expanded && (
          <div
            id={detailsId}
            className="mt-3 space-y-3 border-t border-border pt-3 text-sm"
          >
            {interaction.recommendation && (
              <div>
                <h5 className="font-bold">Recommendation</h5>
                <p>{interaction.recommendation}</p>
              </div>
            )}
            {interaction.mechanism && (
              <div>
                <h5 className="font-bold">Mechanism</h5>
                <p className="text-muted-foreground">{interaction.mechanism}</p>
              </div>
            )}
            {interaction.evidence && (
              <p>
                Basis:{" "}
                {EVIDENCE_LABELS[interaction.evidence] || interaction.evidence}
              </p>
            )}
            {interaction.sources.length > 0 && (
              <div>
                <h5 className="font-bold">Sources</h5>
                <ul className="space-y-0.5 text-muted-foreground">
                  {interaction.sources.map((source, index) => (
                    <li key={index}>{source}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

export function InteractionWarnings({
  remedyName,
  precautions,
}: InteractionWarningsProps): React.ReactElement | null {
  const [outcome, setOutcome] = useState<InteractionOutcome<
    Interaction[]
  > | null>(null);

  useEffect(() => {
    let cancelled = false;

    void readInteractionsFor(remedyName).then((result) => {
      if (!cancelled) setOutcome(result);
    });

    return () => {
      cancelled = true;
    };
  }, [remedyName]);

  if (outcome === null) {
    return (
      <LeafletSection title="Interaction Warnings">
        <div className="space-y-2">
          <div className="h-4 w-3/4 animate-pulse rounded-sm bg-muted" />
          <div className="h-4 w-1/2 animate-pulse rounded-sm bg-muted" />
        </div>
      </LeafletSection>
    );
  }

  if (outcome.kind === "unknown") {
    return (
      <LeafletSection title="Interaction Warnings">
        <InteractionUnavailable
          reason={outcome.reason}
          message={outcome.message}
          retryAfter={outcome.retryAfter}
          subject={remedyName}
        />
      </LeafletSection>
    );
  }

  const interactions = outcome.data;

  const fromPrecautions = precautionWarnings(precautions);

  if (interactions.length === 0 && fromPrecautions.length > 0) {
    return (
      <LeafletSection title="Interaction Warnings">
        <p>
          We have no recorded interaction for {remedyName}, but its own
          precautions warn:
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 font-semibold">
          {fromPrecautions.map((sentence) => (
            <li key={sentence}>{sentence}</li>
          ))}
        </ul>
        <p className="mt-2">
          Ask your doctor or pharmacist before combining it with any medication.
        </p>
      </LeafletSection>
    );
  }

  if (interactions.length === 0) {
    return (
      <LeafletSection title="Interaction Warnings">
        <p>
          No known drug interactions found for {remedyName} in our database.
          This does not guarantee the absence of interactions. Always consult
          your healthcare provider.
        </p>
      </LeafletSection>
    );
  }

  const hasSevereOrContraindicated = interactions.some(({ severity }) => {
    const presentation = severityPresentation(severity);
    return (
      presentation === SEVERITY_CONFIG.severe ||
      presentation === SEVERITY_CONFIG.contraindicated
    );
  });

  return (
    <LeafletSection title={`Interaction Warnings (${interactions.length})`}>
      {hasSevereOrContraindicated && (
        <p role="alert" className="mb-3 font-bold">
          This remedy has known severe or contraindicated interactions with
          certain medications. Consult your healthcare provider before use.
        </p>
      )}
      <ul className="space-y-2">
        {interactions.map((interaction) => (
          <WarningItem
            key={interaction.id}
            interaction={interaction}
            remedyName={remedyName}
          />
        ))}
      </ul>
    </LeafletSection>
  );
}
