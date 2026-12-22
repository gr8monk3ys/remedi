/**
 * @vitest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FavoriteCard } from "@/components/dashboard/FavoriteCard";

const favorite = {
  id: "fav-1",
  remedyId: "turmeric",
  remedyName: "Turmeric (Curcumin)",
  collectionName: "Daily Stack",
  notes: "With breakfast",
  createdAt: new Date("2026-12-01T00:00:00Z"),
} as React.ComponentProps<typeof FavoriteCard>["favorite"];

describe("FavoriteCard", () => {
  it.each(["grid", "list"] as const)(
    "names the remedy once and links to it in %s view",
    (viewMode) => {
      render(<FavoriteCard favorite={favorite} viewMode={viewMode} />);

      const links = screen.getAllByRole("link", {
        name: "Turmeric (Curcumin)",
      });
      expect(links).toHaveLength(1);
      expect(links[0]).toHaveAttribute("href", "/remedy/turmeric");
    },
  );
});
