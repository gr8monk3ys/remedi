/**
 * Tests for MedicationCabinetList.
 *
 * The property under test: a failed cabinet interaction check must be visible.
 * This component used to swallow every failure, so a 401, a 403 plan gate or a
 * 500 all rendered exactly like a clean result over a user's real medication
 * list.
 */

import { fromPartial } from "@total-typescript/shoehorn";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MedicationCabinetList } from "@/components/dashboard/MedicationCabinetList";

const MEDICATIONS = [
  {
    id: "1",
    name: "Warfarin",
    type: "pharmaceutical",
    dosage: null,
    frequency: null,
    startDate: null,
    notes: null,
    isActive: true,
  },
  {
    id: "2",
    name: "St. John's Wort",
    type: "natural_remedy",
    dosage: null,
    frequency: null,
    startDate: null,
    notes: null,
    isActive: true,
  },
];

function respondWith(body: unknown) {
  global.fetch = vi.fn().mockResolvedValue(
    fromPartial<Response>({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => body,
    }),
  );
}

async function clickCheck() {
  await userEvent.click(
    screen.getByRole("button", { name: /Check Interactions/i }),
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("MedicationCabinetList interaction check", () => {
  it("surfaces a server failure instead of showing nothing", async () => {
    respondWith({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "boom", statusCode: 500 },
    });

    render(<MedicationCabinetList initialMedications={MEDICATIONS} />);
    await clickCheck();

    await waitFor(() =>
      expect(
        screen.getByText(/Interaction check unavailable/i),
      ).toBeInTheDocument(),
    );
  });

  it("surfaces the plan gate rather than an empty result", async () => {
    respondWith({
      success: false,
      error: {
        code: "FORBIDDEN",
        message: "Cabinet interaction checking requires a Basic plan or higher",
        statusCode: 403,
      },
    });

    render(<MedicationCabinetList initialMedications={MEDICATIONS} />);
    await clickCheck();

    await waitFor(() =>
      expect(
        screen.getByText(/Interaction checking needs a paid plan/i),
      ).toBeInTheDocument(),
    );
  });

  it("reports a genuine empty result as a checked result", async () => {
    respondWith({
      success: true,
      data: { interactions: [], unrecognized: [], count: 0 },
    });

    render(<MedicationCabinetList initialMedications={MEDICATIONS} />);
    await clickCheck();

    await waitFor(() =>
      expect(
        screen.getByText(/No known interactions were found/i),
      ).toBeInTheDocument(),
    );
    expect(
      screen.queryByText(/Interaction check unavailable/i),
    ).not.toBeInTheDocument();
  });

  it("drops an all-clear once the cabinet it was checked against changes", async () => {
    const third = {
      id: "3",
      name: "Ibuprofen",
      type: "pharmaceutical",
      dosage: null,
      frequency: null,
      startDate: null,
      notes: null,
      isActive: true,
    };
    render(
      <MedicationCabinetList initialMedications={[...MEDICATIONS, third]} />,
    );

    respondWith({
      success: true,
      data: { interactions: [], unrecognized: [], count: 0 },
    });
    await clickCheck();
    await waitFor(() =>
      expect(
        screen.getByText(/No known interactions were found/i),
      ).toBeInTheDocument(),
    );

    respondWith({ success: true, data: null });
    await userEvent.click(
      screen.getByRole("button", { name: /Remove Ibuprofen/i }),
    );

    await waitFor(() =>
      expect(screen.queryByText("Ibuprofen")).not.toBeInTheDocument(),
    );
    expect(
      screen.queryByText(/No known interactions were found/i),
    ).not.toBeInTheDocument();
  });

  it("does not give an all-clear that includes a medication it could not identify", async () => {
    respondWith({
      success: true,
      data: { interactions: [], unrecognized: ["Ibuprofen"], count: 0 },
    });

    render(<MedicationCabinetList initialMedications={MEDICATIONS} />);
    await clickCheck();

    expect(
      await screen.findByRole("heading", { name: "Not checked: Ibuprofen" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/No known interactions were found/i),
    ).not.toBeInTheDocument();
  });

  it("renders the interactions it finds", async () => {
    respondWith({
      success: true,
      data: {
        interactions: [
          {
            id: "1",
            substanceA: "Warfarin",
            substanceAType: "pharmaceutical",
            substanceB: "St. John's Wort",
            substanceBType: "natural_remedy",
            severity: "severe",
            description: "Reduces anticoagulant effect.",
            mechanism: null,
            recommendation: null,
            evidence: "established",
            sources: [],
          },
        ],
        unrecognized: [],
        count: 1,
      },
    });

    render(<MedicationCabinetList initialMedications={MEDICATIONS} />);
    await clickCheck();

    await waitFor(() =>
      expect(screen.getByText(/Interaction Alerts/i)).toBeInTheDocument(),
    );
    expect(
      screen.getByText(/Reduces anticoagulant effect/i),
    ).toBeInTheDocument();
    // The alert was red text on the severity red, so nobody could read it.
    const pair = screen.getByRole("heading", {
      name: "Warfarin + St. John's Wort",
    });
    expect(pair.closest(".text-destructive")).toBeNull();
    expect(pair.closest(".bg-severity-severe")).toHaveClass("text-white");
  });
});
