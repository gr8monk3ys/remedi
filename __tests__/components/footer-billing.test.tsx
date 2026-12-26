import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Footer } from "@/components/ui/footer";

describe("Footer billing link", () => {
  it("links every page to the billing and refund terms", () => {
    render(<Footer />);
    expect(
      screen.getByRole("link", { name: "Billing and refunds" }),
    ).toHaveAttribute("href", "/legal/terms#billing");
  });
});
