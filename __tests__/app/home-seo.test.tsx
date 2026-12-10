/**
 * The homepage says plainly what Remedi is, and describes the app in JSON-LD.
 */

import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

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

describe("homepage, for search and answer engines", () => {
  it("opens with a plain sentence saying what Remedi is and who it is for", () => {
    render(<Home />);
    expect(
      screen.getByText(
        "Remedi is a natural remedy reference for people who take medication",
      ),
    ).toBeInTheDocument();
  });

  it("ships WebApplication JSON-LD made by the shared Person", () => {
    const { container } = render(<Home />);
    const nodes = [
      ...container.querySelectorAll('script[type="application/ld+json"]'),
    ].map((script) => JSON.parse(script.textContent ?? "{}"));
    expect(nodes).toContainEqual(
      expect.objectContaining({
        "@type": "WebApplication",
        creator: { "@id": "https://lscaturchio.xyz/#person" },
      }),
    );
  });
});
