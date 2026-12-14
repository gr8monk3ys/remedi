import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EffectivenessChart } from "@/components/journal/EffectivenessChart";

const point = (date: string, rating: number) => ({
  date,
  rating,
  mood: null,
  energyLevel: null,
  sleepQuality: null,
});

describe("EffectivenessChart", () => {
  it("asks for another entry instead of drawing a trend from one point", () => {
    render(<EffectivenessChart data={[point("2026-12-13", 4)]} />);
    expect(
      screen.getByText(/log another entry to see a trend/i),
    ).toBeInTheDocument();
  });

  it("labels each bar with its rating so the chart reads without colour", () => {
    render(
      <EffectivenessChart
        data={[point("2026-12-01", 2), point("2026-12-08", 5)]}
      />,
    );
    expect(
      screen.getByLabelText("2026-12-01: rated 2 out of 5"),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText("2026-12-08: rated 5 out of 5"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/log another entry/i)).not.toBeInTheDocument();
  });

  it("draws bars in the palette's chart colour, not off-palette greens", () => {
    const { container } = render(
      <EffectivenessChart
        data={[point("2026-12-01", 4), point("2026-12-08", 5)]}
      />,
    );
    expect(container.innerHTML).not.toMatch(
      /bg-(lime|green|red|orange|amber)-/,
    );
  });
});
