import type { InteractionOutcome } from "@/lib/interactions/read";
import type { CheckResponse } from "./interaction.types";
import { InteractionCard } from "./InteractionCard";
import { InteractionUnavailable } from "./InteractionUnavailable";
import { UnrecognizedSubstances, joinNames } from "./UnrecognizedSubstances";

/**
 * Renders the result of an interaction check.
 *
 * Takes the outcome rather than a payload: the "none found" panel below is
 * reachable only from the `known` arm, so a failed check cannot be rendered
 * as a clean one no matter how the caller is written. The panel also needs at
 * least one pair that was really checked, and names the substances it covers.
 */
export function InteractionResults({
  outcome,
}: {
  outcome: InteractionOutcome<CheckResponse>;
}): React.ReactElement {
  if (outcome.kind === "unknown") {
    return (
      <InteractionUnavailable
        reason={outcome.reason}
        message={outcome.message}
        retryAfter={outcome.retryAfter}
      />
    );
  }

  const results = outcome.data;

  return (
    <div className="space-y-4">
      <UnrecognizedSubstances names={results.unrecognized} />

      {/* Summary */}
      {results.pairsChecked > 0 && (
        <p className="text-lg">
          Checked{" "}
          <span className="font-bold">
            {results.pairsChecked}{" "}
            {results.pairsChecked === 1 ? "pair" : "pairs"}
          </span>{" "}
          across{" "}
          <span className="font-bold">
            {results.substancesChecked.length}{" "}
            {results.substancesChecked.length === 1
              ? "substance"
              : "substances"}
          </span>
          .
          {results.interactionsFound > 0 ? (
            <>
              {" "}
              Found{" "}
              <span className="font-bold">
                {results.interactionsFound}{" "}
                {results.interactionsFound === 1
                  ? "interaction"
                  : "interactions"}
              </span>
              .
            </>
          ) : (
            <> No known interactions found in our database.</>
          )}
        </p>
      )}

      {/* Interaction cards */}
      {results.interactions.length > 0 && (
        <div className="space-y-4">
          {results.interactions.map((interaction) => (
            <InteractionCard key={interaction.id} interaction={interaction} />
          ))}
        </div>
      )}
      {results.interactions.length === 0 && results.pairsChecked > 0 && (
        <div className="rounded-lg border-2 border-foreground bg-card p-5">
          <h3 className="text-2xl font-extrabold leading-tight">
            No Known Interactions Found
          </h3>
          <p className="mt-1 max-w-[62ch]">
            No interactions between {joinNames(results.substancesChecked)} are
            recorded in our database, which does not hold every interaction.
            Check with your doctor or pharmacist before taking them together.
          </p>
        </div>
      )}
    </div>
  );
}
