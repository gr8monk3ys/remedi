/**
 * Tests for InteractionResults.
 *
 * The property under test: the green "No Known Interactions Found" panel is
 * reachable only from a `known` outcome. A failed check must never render as
 * a clean one.
 */

import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { InteractionResults } from "@/components/interactions/InteractionResults";
import type { InteractionOutcome } from "@/lib/interactions/read";
import type { CheckResponse } from "@/components/interactions/interaction.types";

const EMPTY: InteractionOutcome<CheckResponse> = {
  kind: "known",
  data: {
    interactions: [],
    substancesChecked: ["Chamomile", "Ibuprofen"],
    unrecognized: [],
    pairsChecked: 1,
    interactionsFound: 0,
  },
};

const FOUND: InteractionOutcome<CheckResponse> = {
  kind: "known",
  data: {
    interactions: [
      {
        id: "1",
        substanceA: "St. John's Wort",
        substanceAType: "natural_remedy",
        substanceB: "Warfarin",
        substanceBType: "pharmaceutical",
        severity: "severe",
        description: "Reduces anticoagulant effect.",
        mechanism: null,
        recommendation: null,
        evidence: "established",
        sources: [],
      },
    ],
    substancesChecked: ["St. John's Wort", "Warfarin"],
    unrecognized: [],
    pairsChecked: 1,
    interactionsFound: 1,
  },
};

describe("InteractionResults", () => {
  it("shows the all-clear only for a known, empty result", () => {
    render(<InteractionResults outcome={EMPTY} />);

    // The summary line repeats the phrase, so anchor on the panel heading.
    expect(
      screen.getByRole("heading", { name: /No Known Interactions Found/i }),
    ).toBeInTheDocument();
  });

  it("sends an empty result to a doctor or pharmacist, never calls it safe", () => {
    render(<InteractionResults outcome={EMPTY} />);
    const panel = screen
      .getByRole("heading", { name: /No Known Interactions Found/i })
      .closest("div") as HTMLElement;
    expect(panel).toHaveTextContent(/doctor or pharmacist/i);
    expect(panel).not.toHaveTextContent(/\bsafe\b/i);
  });

  it("gives no all-clear when a substance was not identified", () => {
    render(
      <InteractionResults
        outcome={{
          kind: "known",
          data: {
            interactions: [],
            substancesChecked: ["Warfarin"],
            unrecognized: ["asdf"],
            pairsChecked: 0,
            interactionsFound: 0,
          },
        }}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Not checked: asdf" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/No Known Interactions/i)).toBeNull();
  });

  it("limits the all-clear to the substances it checked", () => {
    render(
      <InteractionResults
        outcome={{
          kind: "known",
          data: {
            interactions: [],
            substancesChecked: ["Vitamin C", "Ibuprofen"],
            unrecognized: ["asdf"],
            pairsChecked: 1,
            interactionsFound: 0,
          },
        }}
      />,
    );

    expect(
      screen.getByText(/No interactions between Vitamin C and Ibuprofen/),
    ).toBeInTheDocument();
    expect(screen.getByText(/could not identify asdf/)).toBeInTheDocument();
  });

  it("renders the interactions it was given", () => {
    render(<InteractionResults outcome={FOUND} />);

    expect(screen.getByText(/Warfarin/)).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: /No Known Interactions Found/i }),
    ).not.toBeInTheDocument();
  });

  it.each([
    ["unavailable", "Interaction check unavailable"],
    ["unauthenticated", "Sign in to check interactions"],
    ["rate-limited", "Too many checks just now"],
    ["plan-required", "Interaction checking needs a paid plan"],
  ] as const)("never shows the all-clear for reason %s", (reason, heading) => {
    render(
      <InteractionResults
        outcome={{ kind: "unknown", reason, message: "nope" }}
      />,
    );

    expect(screen.getByText(heading)).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: /No Known Interactions Found/i }),
    ).not.toBeInTheDocument();
  });

  it("says one pair, not one pairs, when two substances were checked", () => {
    render(<InteractionResults outcome={FOUND} />);

    expect(
      screen.getByText(
        (_, el) => el?.tagName === "SPAN" && el.textContent === "1 pair",
      ),
    ).toBeInTheDocument();
  });
});
