/**
 * Tests for InteractionWarnings.
 *
 * The critical property under test: a failed lookup must never be presented as
 * "no known interactions". On a health product that turns an outage into a
 * false medical all-clear.
 */

import { fromPartial } from "@total-typescript/shoehorn";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { InteractionWarnings } from "@/components/interactions/InteractionWarnings";
import { precautionsWarnAboutMedicines } from "@/lib/combination-caution";
import { allNaturalRemedies } from "@/prisma/seed-data";

const REMEDY = "St. John's Wort";

// The reads now go through apiClient, which inspects content-type before
// parsing, so a stubbed Response needs headers. The assertions below are
// unchanged: they are the regression guard for this component.
function mockFetchOnce(response: Partial<Response> & { json: () => unknown }) {
  global.fetch = vi.fn().mockResolvedValue(
    fromPartial<Response>({
      headers: new Headers({ "content-type": "application/json" }),
      ...response,
    }),
  );
}

describe("InteractionWarnings", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the 'no known interactions' message only on a successful empty result", async () => {
    mockFetchOnce({
      ok: true,
      json: async () => ({ success: true, data: [] }),
    });

    render(<InteractionWarnings remedyName={REMEDY} />);

    await waitFor(() =>
      expect(
        screen.getByText(/No known drug interactions found/),
      ).toBeInTheDocument(),
    );
  });

  // Seen live on Hibiscus: Precautions said "May interact with blood pressure
  // and diabetes medications" while this box said "No known drug
  // interactions found". The remedy's own precautions outrank an empty table.
  it("shows the precautions' interaction warning instead of 'no known interactions'", async () => {
    mockFetchOnce({
      ok: true,
      json: async () => ({ success: true, data: [] }),
    });

    render(
      <InteractionWarnings
        remedyName="Hibiscus"
        precautions="May lower blood pressure. May interact with blood pressure and diabetes medications."
      />,
    );

    await waitFor(() =>
      expect(
        screen.getByText(
          "May interact with blood pressure and diabetes medications.",
        ),
      ).toBeInTheDocument(),
    );
    expect(
      screen.queryByText(/No known drug interactions found/),
    ).not.toBeInTheDocument();
  });

  it("still says 'no known interactions' when the precautions name none", async () => {
    mockFetchOnce({
      ok: true,
      json: async () => ({ success: true, data: [] }),
    });

    render(
      <InteractionWarnings
        remedyName="Probiotic"
        precautions="Generally safe. Start with a low dose."
      />,
    );

    await waitFor(() =>
      expect(
        screen.getByText(/No known drug interactions found/),
      ).toBeInTheDocument(),
    );
  });

  it("does not claim 'no known interactions' when the API returns an error envelope", async () => {
    // A rate limit or database error returns a parseable {success:false} body.
    mockFetchOnce({
      ok: false,
      json: async () => ({
        success: false,
        error: { code: "RATE_LIMIT_EXCEEDED", message: "Too many requests" },
      }),
    });

    render(<InteractionWarnings remedyName={REMEDY} />);

    await waitFor(() =>
      expect(
        screen.getByText(/could not check for interactions/i),
      ).toBeInTheDocument(),
    );
    expect(
      screen.queryByText(/No known drug interactions found/),
    ).not.toBeInTheDocument();
  });

  it("does not claim 'no known interactions' when the request throws", async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error("network down"));

    render(<InteractionWarnings remedyName={REMEDY} />);

    await waitFor(() =>
      expect(
        screen.getByText(/could not check for interactions/i),
      ).toBeInTheDocument(),
    );
    expect(
      screen.queryByText(/No known drug interactions found/),
    ).not.toBeInTheDocument();
  });

  it("does not claim 'no known interactions' when the body is unparseable", async () => {
    mockFetchOnce({
      ok: true,
      json: async () => {
        throw new Error("invalid json");
      },
    });

    render(<InteractionWarnings remedyName={REMEDY} />);

    await waitFor(() =>
      expect(
        screen.getByText(/could not check for interactions/i),
      ).toBeInTheDocument(),
    );
  });

  it("renders returned interactions", async () => {
    mockFetchOnce({
      ok: true,
      json: async () => ({
        success: true,
        data: [
          {
            id: "1",
            substanceA: REMEDY,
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
      }),
    });

    render(<InteractionWarnings remedyName={REMEDY} />);

    await waitFor(() =>
      expect(screen.getByText(/Warfarin/)).toBeInTheDocument(),
    );
    expect(
      screen.queryByText(/No known drug interactions found/),
    ).not.toBeInTheDocument();
  });

  it("names the drug, and what the row was recorded for, when the page's name differs", async () => {
    mockFetchOnce({
      ok: true,
      json: async () => ({
        success: true,
        data: [
          {
            id: "1",
            substanceA: "Garlic Supplements",
            substanceAType: "natural_remedy",
            substanceB: "Warfarin",
            substanceBType: "pharmaceutical",
            severity: "moderate",
            description: "May increase bleeding risk.",
            mechanism: null,
            recommendation: null,
            evidence: "established",
            sources: [],
          },
        ],
      }),
    });

    render(<InteractionWarnings remedyName="Garlic (Allium sativum)" />);

    expect(await screen.findByText("Warfarin")).toBeInTheDocument();
    expect(
      screen.getByText("Recorded for Garlic Supplements"),
    ).toBeInTheDocument();
  });

  // Seen live on White Willow Bark: search flagged it beside an NSAID for its
  // bleeding precaution, while its own page said "No known drug interactions".
  // Search and this box must read precautions with the same rule.
  it("shows White Willow Bark's bleeding precaution", async () => {
    mockFetchOnce({
      ok: true,
      json: async () => ({ success: true, data: [] }),
    });

    render(
      <InteractionWarnings
        remedyName="White Willow Bark"
        precautions="Avoid if allergic to aspirin. Not for children due to Reye syndrome risk. May increase bleeding: avoid with bleeding disorders or before surgery."
      />,
    );

    expect(
      await screen.findByText(
        "May increase bleeding: avoid with bleeding disorders or before surgery.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/No known drug interactions found/),
    ).not.toBeInTheDocument();
  });

  const flagged = allNaturalRemedies.filter((remedy) =>
    precautionsWarnAboutMedicines(remedy.precautions),
  );

  it("finds seeded remedies whose precautions search would flag", () => {
    expect(flagged.length).toBeGreaterThan(10);
  });

  it.each(flagged.map((remedy) => [remedy.name, remedy.precautions] as const))(
    "%s: a precaution search flags is never answered with 'no known interactions'",
    async (name, precautions) => {
      mockFetchOnce({
        ok: true,
        json: async () => ({ success: true, data: [] }),
      });

      render(
        <InteractionWarnings remedyName={name} precautions={precautions} />,
      );

      expect(
        await screen.findByText(/its own precautions warn/),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(/No known drug interactions found/),
      ).not.toBeInTheDocument();
    },
  );
});
