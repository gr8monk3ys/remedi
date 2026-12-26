/**
 * UsageProgress with a limit of 0.
 *
 * Seen on the subscription page for a free account: "AI Searches 0 / 0
 * (NaN%)". A limit of 0 means the feature is not on the plan, which is not a
 * spent allowance and not a number to divide by.
 */

import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { UsageProgress } from "@/components/dashboard/UsageProgress";

describe("UsageProgress", () => {
  it("says a feature with a zero limit is not on the plan", () => {
    render(
      <UsageProgress usage={{ current: 0, limit: 0, label: "AI Searches" }} />,
    );

    expect(screen.getByText("Not on your plan")).toBeInTheDocument();
    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
    expect(screen.queryByText(/0 \/ 0/)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/You have reached your limit/),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-label",
      "AI Searches: Not on your plan",
    );
  });

  it("still shows usage against a real limit", () => {
    render(
      <UsageProgress usage={{ current: 2, limit: 10, label: "Searches" }} />,
    );

    expect(screen.getByText("(20%)")).toBeInTheDocument();
  });
});
