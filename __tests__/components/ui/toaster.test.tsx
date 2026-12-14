/**
 * Tests for Toaster.
 *
 * The property under test: while the comparison bar is open, toasts sit above
 * it. A toast over the bar covered "Compare Now" for four seconds after every
 * favourite saved from the results.
 */

import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";

const sonner = vi.fn();
vi.mock("sonner", () => ({
  Toaster: (props: Record<string, unknown>) => {
    sonner(props);
    return null;
  },
}));
vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light" }),
}));

import { Toaster } from "@/components/ui/toaster";

describe("Toaster", () => {
  it("lifts toasts clear of the comparison bar while it is open", () => {
    render(<Toaster raised />);

    expect(sonner).toHaveBeenLastCalledWith(
      expect.objectContaining({
        offset: expect.objectContaining({ bottom: 88 }),
      }),
    );
  });

  it("uses the default position when the bar is closed", () => {
    render(<Toaster />);

    expect(sonner).toHaveBeenLastCalledWith(
      expect.objectContaining({ offset: undefined }),
    );
  });
});
