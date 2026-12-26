/**
 * Tests for JournalOverview.
 *
 * The property under test: logging an entry updates the counters at the top
 * of the page, not only the list below them.
 */

import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { JournalOverview } from "@/components/journal/JournalOverview";

// The real modal pulls in framer-motion and the router; a stand-in is enough
// to see that the upgrade path opens it.
vi.mock("@/components/upgrade/UpgradeModal", () => ({
  UpgradeModal: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div role="dialog" aria-label="Upgrade" /> : null,
}));

let submit: ((entry: Record<string, unknown>) => void) | undefined;
vi.mock("@/components/journal/JournalEntryForm", () => ({
  JournalEntryForm: ({
    onSubmit,
  }: {
    onSubmit: (entry: Record<string, unknown>) => void;
  }) => {
    submit = onSubmit;
    return null;
  },
}));

const existing = {
  id: "e1",
  remedyId: "r1",
  remedyName: "Acai Berry",
  date: new Date("2026-12-01"),
  rating: 4,
  symptoms: [],
  sideEffects: [],
  dosageTaken: null,
  notes: null,
  mood: null,
  energyLevel: null,
  sleepQuality: null,
};

describe("JournalOverview", () => {
  it("counts a newly logged entry and its new remedy", async () => {
    render(
      <JournalOverview
        trackedRemedies={[{ remedyId: "r1", remedyName: "Acai Berry" }]}
        recentEntries={[existing]}
        totalEntries={1}
        plan="basic"
      />,
    );
    screen.getByRole("button", { name: /New Entry/i }).click();
    await vi.waitFor(() => expect(submit).toBeDefined());

    submit!({
      id: "e2",
      remedyId: "r2",
      remedyName: "Turmeric (Curcumin)",
      date: "2026-12-14T00:00:00.000Z",
      rating: 4,
    });

    // Both counters move: two entries, two tracked remedies.
    expect(await screen.findAllByText("2")).toHaveLength(2);
    expect(
      screen.getByRole("link", { name: /Turmeric \(Curcumin\)/ }),
    ).toBeInTheDocument();
  });

  // Seen in a local walk: a free account saw "New Entry", filled the form,
  // and the server refused it with a 403. The page now offers the upgrade
  // instead of a form it will not accept.
  it("offers a free account an upgrade instead of a form the server refuses", async () => {
    render(
      <JournalOverview
        trackedRemedies={[]}
        recentEntries={[]}
        totalEntries={0}
        plan="free"
      />,
    );

    expect(
      screen.queryByRole("button", { name: /New Entry/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/journal entries are part of the Basic plan/i),
    ).toBeInTheDocument();

    screen.getByRole("button", { name: /Upgrade to add entries/i }).click();
    expect(
      await screen.findByRole("dialog", { name: "Upgrade" }),
    ).toBeInTheDocument();
  });
});
