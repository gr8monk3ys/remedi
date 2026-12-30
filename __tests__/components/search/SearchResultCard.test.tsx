/**
 * SearchResultCard Component Tests
 *
 * Tests for the search result card component including:
 * - Rendering remedy name, description, category badge
 * - Favorite toggle button
 * - Compare toggle button
 * - Click navigation to remedy detail
 * - Similarity score display
 * - Matching nutrients display
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SearchResultCard } from "@/components/search/SearchResultCard";
import type { SearchResult } from "@/components/search/types";

// Mock the CompareContext
const mockIsInComparison = vi.fn();
const mockAddToCompare = vi.fn();
const mockRemoveFromCompare = vi.fn();

vi.mock("@/lib/context/CompareContext", () => ({
  useCompare: vi.fn(() => ({
    isInComparison: mockIsInComparison,
    addToCompare: mockAddToCompare,
    removeFromCompare: mockRemoveFromCompare,
    isFull: false,
    items: [],
    maxItems: 4,
    clearComparison: vi.fn(),
    getCompareUrl: vi.fn(() => "/compare"),
  })),
}));

// Mock next/image to render a standard img tag
vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: (props: Record<string, unknown>) => <img {...props} />,
}));

const mockResult: SearchResult = {
  id: "remedy-1",
  name: "Turmeric",
  description: "Natural anti-inflammatory spice used in traditional medicine",
  category: "Herbal Remedy",
  imageUrl: "https://example.com/turmeric.jpg",
  matchingNutrients: ["Curcumin", "Vitamin C"],
  similarityScore: 0.85,
};

const defaultProps = {
  result: mockResult,
  isFavorite: false,
  isLoading: false,
  onFavoriteToggle: vi.fn(),
  onViewDetails: vi.fn(),
};

describe("SearchResultCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsInComparison.mockReturnValue(false);
  });

  it("renders the remedy name", () => {
    render(<SearchResultCard {...defaultProps} />);
    expect(screen.getByText("Turmeric")).toBeInTheDocument();
  });

  it("renders the remedy description", () => {
    render(<SearchResultCard {...defaultProps} />);
    expect(
      screen.getByText(
        "Natural anti-inflammatory spice used in traditional medicine",
      ),
    ).toBeInTheDocument();
  });

  it("renders the category badge", () => {
    render(<SearchResultCard {...defaultProps} />);
    expect(screen.getByText("Herbal Remedy")).toBeInTheDocument();
  });

  it("renders the remedy image when imageUrl is provided", () => {
    render(<SearchResultCard {...defaultProps} />);
    const img = screen.getByAltText("Turmeric");
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute("src", "https://example.com/turmeric.jpg");
  });

  // Almost no remedy has a photo yet. The card used to hold the space open,
  // first with "No Image" and then with the same leaf on every result.
  it("shows no picture and no stand-in for one when imageUrl is missing", () => {
    const resultWithoutImage: SearchResult = {
      ...mockResult,
      imageUrl: undefined,
    };
    render(<SearchResultCard {...defaultProps} result={resultWithoutImage} />);
    expect(screen.queryByText("No Image")).not.toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  // The caveat used to be a tooltip, which a phone never shows.
  it.each([
    [
      "Alternative",
      "Similar use",
      "Does not treat what your medication treats or replace it",
    ],
    [
      "Complementary",
      "Complementary",
      "Alongside your medication, never instead of it",
    ],
    ["Supportive", "Supportive", "General support only"],
  ])(
    "prints the limit of a %s label in plain sight",
    (replacementType, label, limit) => {
      render(
        <SearchResultCard
          {...defaultProps}
          result={{ ...mockResult, replacementType }}
        />,
      );
      expect(screen.getByText(label)).toBeVisible();
      expect(screen.getByText(limit)).toBeVisible();
    },
  );

  // Seen live: Hibiscus for Lisinopril read "Complementary — Alongside your
  // medication", though both lower blood pressure.
  it.each(["Complementary", "Alternative", "Supportive"])(
    "replaces a %s label with a same-effect warning",
    (replacementType) => {
      render(
        <SearchResultCard
          {...defaultProps}
          result={{
            ...mockResult,
            replacementType,
            caution: { kind: "same-effect", effect: "blood pressure" },
          }}
        />,
      );
      expect(screen.getByText("Same effect as your medication")).toBeVisible();
      expect(
        screen.getByText(
          "Both act on blood pressure, so taking both may add up. Ask your pharmacist before combining.",
        ),
      ).toBeVisible();
      expect(screen.queryByText(/alongside your medication/i)).toBeNull();
      expect(screen.queryByText("Similar use")).toBeNull();
      expect(screen.queryByText(/% relevance/)).toBeNull();
    },
  );

  it("warns when only the remedy's precautions name the effect", () => {
    render(
      <SearchResultCard
        {...defaultProps}
        result={{
          ...mockResult,
          replacementType: "Complementary",
          caution: { kind: "precaution", effect: "bleeding" },
        }}
      />,
    );
    expect(screen.getByText("May interact with your medication")).toBeVisible();
    expect(
      screen.getByText(
        "Its precautions warn about bleeding. Ask your pharmacist before combining.",
      ),
    ).toBeVisible();
    expect(screen.queryByText(/alongside your medication/i)).toBeNull();
  });

  it("renders Add to favorites label when not favorited", () => {
    render(<SearchResultCard {...defaultProps} />);
    expect(
      screen.getByRole("button", { name: "Add to favorites" }),
    ).toBeInTheDocument();
  });

  it("renders Remove from favorites label when favorited", () => {
    render(<SearchResultCard {...defaultProps} isFavorite={true} />);
    expect(
      screen.getByRole("button", { name: "Remove from favorites" }),
    ).toBeInTheDocument();
  });

  it("renders the compare toggle button with Add to comparison label", () => {
    render(<SearchResultCard {...defaultProps} />);
    expect(
      screen.getByRole("button", { name: "Add to comparison" }),
    ).toBeInTheDocument();
  });

  it("renders matching nutrients", () => {
    render(<SearchResultCard {...defaultProps} />);
    expect(screen.getByText("Curcumin")).toBeInTheDocument();
    expect(screen.getByText("Vitamin C")).toBeInTheDocument();
    expect(screen.getByText(/Nutrients:/)).toBeInTheDocument();
  });

  it("renders the relevance score", () => {
    render(<SearchResultCard {...defaultProps} />);
    expect(screen.getByText("85% relevance")).toBeInTheDocument();
  });

  it("does not render similarity score when not provided", () => {
    const resultWithoutScore: SearchResult = {
      ...mockResult,
      similarityScore: undefined,
    };
    render(<SearchResultCard {...defaultProps} result={resultWithoutScore} />);
    expect(screen.queryByText(/match/)).not.toBeInTheDocument();
  });

  it("does not render nutrients section when matchingNutrients is empty", () => {
    const resultWithoutNutrients: SearchResult = {
      ...mockResult,
      matchingNutrients: [],
    };
    render(
      <SearchResultCard {...defaultProps} result={resultWithoutNutrients} />,
    );
    expect(screen.queryByText(/Nutrients:/)).not.toBeInTheDocument();
  });

  it("calls onViewDetails with the remedy id when the card is clicked", async () => {
    const user = userEvent.setup();
    const onViewDetails = vi.fn();
    const { container } = render(
      <SearchResultCard {...defaultProps} onViewDetails={onViewDetails} />,
    );

    // Click the card body rather than the title, which is now a real link.
    const card = container.querySelector("[data-search-result-card]");
    expect(card).not.toBeNull();
    await user.click(card as Element);
    expect(onViewDetails).toHaveBeenCalledWith("remedy-1");
  });

  it("exposes the remedy title as a keyboard-reachable link", () => {
    render(<SearchResultCard {...defaultProps} />);

    // Opening a result must not be mouse-only: screen reader and keyboard
    // users need a real link, not a click handler on a div.
    const link = screen.getByRole("link", { name: /Turmeric/ });
    expect(link).toHaveAttribute("href", "/remedy/remedy-1");
  });

  it("calls onFavoriteToggle when favorite button is clicked", async () => {
    const user = userEvent.setup();
    const onFavoriteToggle = vi.fn();
    render(
      <SearchResultCard
        {...defaultProps}
        onFavoriteToggle={onFavoriteToggle}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Add to favorites" }));
    expect(onFavoriteToggle).toHaveBeenCalledWith(
      expect.any(Object),
      "remedy-1",
      "Turmeric",
    );
  });

  it("disables favorite button when isLoading is true", () => {
    render(<SearchResultCard {...defaultProps} isLoading={true} />);
    expect(
      screen.getByRole("button", { name: "Add to favorites" }),
    ).toBeDisabled();
  });

  it("calls addToCompare when compare button is clicked", async () => {
    const user = userEvent.setup();
    mockIsInComparison.mockReturnValue(false);

    render(<SearchResultCard {...defaultProps} />);

    await user.click(screen.getByRole("button", { name: "Add to comparison" }));
    expect(mockAddToCompare).toHaveBeenCalledWith({
      id: "remedy-1",
      name: "Turmeric",
      category: "Herbal Remedy",
      imageUrl: "https://example.com/turmeric.jpg",
    });
  });

  it("calls removeFromCompare when compare button is clicked and already comparing", async () => {
    const user = userEvent.setup();
    mockIsInComparison.mockReturnValue(true);

    render(<SearchResultCard {...defaultProps} />);

    await user.click(
      screen.getByRole("button", { name: "Remove from comparison" }),
    );
    expect(mockRemoveFromCompare).toHaveBeenCalledWith("remedy-1");
  });

  it("does not render description when not provided", () => {
    const resultWithoutDesc: SearchResult = {
      ...mockResult,
      description: undefined,
    };
    render(<SearchResultCard {...defaultProps} result={resultWithoutDesc} />);
    expect(
      screen.queryByText(
        "Natural anti-inflammatory spice used in traditional medicine",
      ),
    ).not.toBeInTheDocument();
  });

  it("does not render category badge when not provided", () => {
    const resultWithoutCategory: SearchResult = {
      ...mockResult,
      category: undefined,
    };
    render(
      <SearchResultCard {...defaultProps} result={resultWithoutCategory} />,
    );
    expect(screen.queryByText("Herbal Remedy")).not.toBeInTheDocument();
  });
});
