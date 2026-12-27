/**
 * A remedy's description reads as a benefit claim ("cardiovascular, immune,
 * and antimicrobial benefits"). The FTC's health guidance accepts traditional
 * use only with a note, as visible and as close as the claim, that it is not
 * proven. So the note sits right under the description, in the same size.
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("@/components/remedy/FavoriteToggle", () => ({
  FavoriteToggle: () => null,
}));

import { RemedyHero } from "@/app/remedy/[id]/RemedyHero";

describe("RemedyHero", () => {
  it("qualifies the description right beside it", () => {
    render(
      <RemedyHero
        id="r1"
        name="Garlic"
        description="Pungent culinary herb with cardiovascular benefits."
        category="Herbal"
        matchingNutrients={[]}
        evidenceLevel="Strong"
      />,
    );
    const description = screen.getByText(/Pungent culinary herb/);
    const note = screen.getByText(/not a proven treatment/i);
    expect(note).toHaveTextContent(/traditional/i);
    expect(note).toHaveTextContent(/doctor or pharmacist/i);
    expect(description.nextElementSibling).toBe(note);
    expect(note.className).toContain("text-lg");
  });
});
