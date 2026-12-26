/**
 * Removing a favorite from search or a remedy page.
 *
 * The optimistic update took the favorite out of the cache, and the request
 * then looked in that cache for its id. It was never there, so every removal
 * failed with "Favorite not found" and the heart filled in again.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const mockGet = vi.fn();
const mockDelete = vi.fn();

vi.mock("@/hooks/use-db-user", () => ({
  useDbUser: () => ({ dbUserId: "u1" }),
}));
vi.mock("@/hooks/use-session-id", () => ({ useSessionId: () => "s1" }));
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  apiClient: {
    get: (...a: unknown[]) => mockGet(...a),
    delete: (...a: unknown[]) => mockDelete(...a),
  },
}));

import { FavoriteToggle } from "@/components/remedy/FavoriteToggle";

const favorite = { id: "fav-1", remedyId: "r1", remedyName: "Garlic" };

beforeEach(() => {
  vi.clearAllMocks();
  mockGet.mockResolvedValue({ favorites: [favorite] });
  mockDelete.mockImplementation(async () => {
    mockGet.mockResolvedValue({ favorites: [] });
    return {};
  });
});

describe("removing a favorite", () => {
  it("deletes the favorite and leaves the heart empty", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <FavoriteToggle remedyId="r1" remedyName="Garlic" />
      </QueryClientProvider>,
    );

    await userEvent.click(
      await screen.findByRole("button", { name: /remove .*favorites/i }),
    );

    await waitFor(() =>
      expect(mockDelete).toHaveBeenCalledWith(
        "/api/favorites?id=fav-1&userId=u1",
      ),
    );
    expect(
      await screen.findByRole("button", { name: /add .*favorites/i }),
    ).toBeInTheDocument();
  });
});
