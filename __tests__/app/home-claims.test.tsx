/**
 * What the homepage lets a label claim.
 *
 * "Similar use: studied or traditionally used for a similar purpose", printed
 * beside a prescription drug, reads as "this remedy treats the same disease".
 * A disclaimer after it ("not a replacement") contradicts the claim instead of
 * fixing it. The label now says what it is (a related symptom) and what it is
 * not (a treatment for the drug's condition), and every place that suggests
 * combining a remedy with a medication names the doctor or pharmacist.
 */

import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { HOME_EXAMPLE } from "@/lib/home-example";

vi.mock("@/components/home/OnboardingWrapper", () => ({
  OnboardingWrapper: () => null,
}));
vi.mock("@/components/home/SearchSection", () => ({
  SearchSection: () => null,
}));
vi.mock("@/components/home/FavoritesSection", () => ({
  FavoritesSection: () => null,
}));

import Home from "@/app/page";

const pageText = (): string => {
  render(<Home />);
  return document.body.textContent ?? "";
};

describe("homepage health claims", () => {
  it("never says Similar use means a similar purpose to the drug", () => {
    expect(pageText()).not.toMatch(/similar purpose/i);
  });

  it("says Similar use is not a treatment for the drug's condition", () => {
    render(<Home />);
    const labels = screen.getByRole("region", {
      name: "What a label is allowed to claim",
    });
    expect(labels).toHaveTextContent(
      "It is not a treatment for the condition the drug treats, and it does not replace the drug.",
    );
  });

  it("names the doctor or pharmacist wherever it suggests combining", () => {
    render(<Home />);
    const labels = screen.getByRole("region", {
      name: "What a label is allowed to claim",
    });
    expect(labels).toHaveTextContent(
      "Ask your doctor or pharmacist before you combine them",
    );
    const example = screen.getByRole("figure");
    expect(example).toHaveTextContent(
      "then ask your pharmacist or doctor, before you take anything with a medication",
    );
  });

  it("prints each example sticker's limit and source, not only its label", () => {
    render(<Home />);
    const example = screen.getByRole("figure");
    expect(example).toHaveTextContent(
      "Does not treat what your medication treats or replace it",
    );
    for (const mapping of HOME_EXAMPLE.mappings) {
      expect(
        within(example).getByText(`Source: ${mapping.source}`),
      ).toBeVisible();
    }
  });
});
