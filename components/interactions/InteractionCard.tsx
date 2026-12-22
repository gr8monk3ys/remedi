"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  EVIDENCE_LABELS,
  severityPresentation,
  type Interaction,
} from "./interaction.types";

/**
 * One interaction, printed like the auxiliary label a pharmacist sticks on
 * the box: the severity sticker first and full width, the pair on it, the
 * explanation on white below.
 */
export function InteractionCard({
  interaction,
}: {
  interaction: Interaction;
}): React.ReactElement {
  const [expanded, setExpanded] = useState(false);
  const config = severityPresentation(interaction.severity);

  return (
    <article className="overflow-hidden rounded-lg bg-card">
      <div className={cn("p-4 sm:px-5", config.stickerClassName)}>
        <p className="flex items-center gap-2 text-base font-bold">
          <config.icon aria-hidden="true" className="h-5 w-5 shrink-0" />
          {config.label}
        </p>
        <h3 className="mt-1 text-2xl font-extrabold leading-tight sm:text-3xl">
          {interaction.substanceA} + {interaction.substanceB}
        </h3>
      </div>

      <div className="p-4 sm:p-5">
        {!config.known && (
          <p className="mb-3 text-sm font-semibold">
            We hold a record of this interaction but not a severity we
            recognise, so we cannot tell you how serious it is. Treat it as
            unassessed and ask a pharmacist or prescriber before combining
            these.
          </p>
        )}
        <p className="max-w-[68ch] leading-relaxed">
          {interaction.description}
        </p>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded}
            aria-label={expanded ? "Collapse details" : "Expand details"}
          >
            {expanded ? "Hide details" : "Why, and what to do"}
            {expanded ? <ChevronUp /> : <ChevronDown />}
          </Button>
          {interaction.evidence && (
            <span className="text-sm text-muted-foreground">
              Basis:{" "}
              <span className="font-semibold text-foreground">
                {EVIDENCE_LABELS[interaction.evidence] || interaction.evidence}
              </span>
            </span>
          )}
        </div>

        {expanded && (
          <div className="mt-5 max-w-[68ch] space-y-4 border-t border-border pt-4">
            {interaction.recommendation && (
              <div>
                <h4 className="text-lg font-bold">Recommendation</h4>
                <p className="mt-0.5 leading-relaxed">
                  {interaction.recommendation}
                </p>
              </div>
            )}

            {interaction.mechanism && (
              <div>
                <h4 className="text-lg font-bold">Mechanism</h4>
                <p className="mt-0.5 leading-relaxed text-muted-foreground">
                  {interaction.mechanism}
                </p>
              </div>
            )}

            {interaction.sources.length > 0 && (
              <div>
                <h4 className="text-lg font-bold">Sources</h4>
                <ul className="mt-0.5 space-y-1">
                  {interaction.sources.map((source, index) => (
                    <li
                      key={index}
                      className="text-sm leading-relaxed text-muted-foreground"
                    >
                      {source}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
