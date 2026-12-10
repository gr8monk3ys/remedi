import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Footer } from "@/components/ui/footer";

describe("Footer", () => {
  it("credits the maker with a link to his site", () => {
    render(<Footer />);
    expect(
      screen.getByRole("link", { name: "Lorenzo Scaturchio" }),
    ).toHaveAttribute("href", "https://lscaturchio.xyz");
    expect(screen.getByText(/not medical advice/i)).toBeInTheDocument();
  });
});
