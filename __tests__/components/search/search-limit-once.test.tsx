/**
 * Hitting the daily search limit says so once.
 *
 * Seen in a local walk: the upgrade popup said "You've reached your daily
 * search limit" while the results box behind it said "You have reached your
 * daily search limit. Upgrade for more." The popup is the way forward, so the
 * box waits until it is closed.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApiClientError } from "@/lib/api/client";

const mockGet = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams("q=ibuprofen"),
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

vi.mock("@/hooks/queries", () => ({
  useFavoritesQuery: () => ({ data: [], isLoading: false }),
  useToggleFavorite: () => ({ mutateAsync: vi.fn() }),
  useSearchHistoryQuery: () => ({ data: [], isLoading: false }),
  usePlanQuery: () => ({ data: { plan: "free" } }),
}));

vi.mock("@/hooks/use-db-user", () => ({
  useDbUser: () => ({ dbUserId: "user-1" }),
}));

vi.mock("@/hooks/use-session-id", () => ({
  useSessionId: () => "session-1",
}));

vi.mock("@/components/upgrade/use-feature-access", () => ({
  useFeatureAccess: () => ({ hasAccess: false }),
}));

vi.mock("@/lib/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/client")>();
  return {
    ...actual,
    apiClient: {
      get: (...a: unknown[]) => mockGet(...a),
      post: vi.fn(),
      delete: vi.fn(),
    },
  };
});

// The real modal is loaded through next/dynamic; a stand-in keeps the test
// about what the search page shows, not about the modal's layout.
vi.mock("next/dynamic", () => ({
  default: () =>
    function UpgradeModalStub({
      isOpen,
      onClose,
    }: {
      isOpen: boolean;
      onClose: () => void;
    }) {
      return isOpen ? (
        <div role="dialog" aria-label="Upgrade">
          <p>You&apos;ve reached your daily search limit</p>
          <button onClick={onClose}>Close</button>
        </div>
      ) : null;
    },
}));

const LIMIT_MESSAGE =
  "You have reached your daily search limit. Upgrade for more.";

beforeEach(() => {
  vi.clearAllMocks();
  mockGet.mockImplementation(async (url: string) => {
    if (url === "/api/ai-search") return { status: "unavailable" };
    throw new ApiClientError(LIMIT_MESSAGE, "LIMIT_EXCEEDED", 429);
  });
});

describe("the search limit message", () => {
  it("shows once: in the popup while it is open, then on the page", async () => {
    const { SearchComponent } = await import("@/components/search");
    render(<SearchComponent />);

    expect(
      await screen.findByRole("dialog", { name: "Upgrade" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/reached your daily search limit/)).toHaveLength(
      1,
    );

    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(await screen.findByText(LIMIT_MESSAGE)).toBeInTheDocument();
    expect(screen.getAllByText(/reached your daily search limit/)).toHaveLength(
      1,
    );
  });
});
