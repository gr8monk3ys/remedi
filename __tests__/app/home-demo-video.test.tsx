/**
 * The homepage shows the narrated product demo, served from public/videos.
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

describe("homepage demo video", () => {
  it("plays the Remedi demo from public/videos with controls", () => {
    render(<Home />);
    const video = screen.getByLabelText(/remedi demo/i);
    expect(video.tagName).toBe("VIDEO");
    expect(video).toHaveAttribute("src", "/videos/remedi-demo.mp4");
    expect(video).toHaveAttribute("controls");
    expect(video).toHaveAttribute("preload", "metadata");
  });
});
