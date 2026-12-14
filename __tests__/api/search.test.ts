/**
 * Tests for /api/search route
 *
 * Tests the three-tier search strategy:
 * 1. Database search
 * 2. OpenFDA API fallback
 * 3. Mock data fallback
 */

import { fromAny, fromPartial } from "@total-typescript/shoehorn";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// Mock the database functions
vi.mock("@/lib/db", () => ({
  searchPharmaceuticals: vi.fn(),
  getNaturalRemediesForPharmaceutical: vi.fn(),
  // A MappingOutcome, not a bare array — the default stub used to return `[]`,
  // which no call site could legally receive.
  generateRemedyMappingsForPharmaceutical: vi
    .fn()
    .mockResolvedValue({ kind: "known", data: [] }),
  upsertPharmaceutical: vi.fn(),
  saveSearchHistory: vi.fn(),
}));

// Mock the OpenFDA API
vi.mock("@/lib/openFDA", () => ({
  searchFdaDrugs: vi.fn(),
}));

// Mock the fuzzy search
vi.mock("@/lib/fuzzy-search", () => ({
  fuzzySearch: vi.fn(),
}));

// Mock rate limiting
vi.mock("@/lib/rate-limit", () => ({
  withRateLimit: vi
    .fn()
    .mockResolvedValue({ allowed: true, result: { success: true } }),
  RATE_LIMITS: { search: { limit: 30, window: 60, identifier: "search" } },
}));

// Mock logger
vi.mock("@/lib/logger", () => ({
  createLogger: vi.fn(() => ({
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  })),
}));

// Mock analytics
vi.mock("@/lib/analytics/user-events", () => ({
  trackUserEventSafe: vi.fn().mockResolvedValue(undefined),
}));

// Next's own after() throws outside a request scope, so the tasks the route
// schedules are collected here and run by the test.
const { afterTasks } = vi.hoisted(() => ({
  afterTasks: [] as Array<() => unknown>,
}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (task: () => unknown) => {
    afterTasks.push(task);
  },
}));

// Mock mock-data module
vi.mock("@/lib/mock-data", () => ({
  MOCK_PHARMACEUTICALS: [],
  MOCK_REMEDY_MAPPINGS: {},
}));

// Mock constants module
vi.mock("@/lib/constants", () => ({
  COMMON_SUFFIXES: ["tablet", "capsule", "pill", "mg", "ml"],
  SPELLING_VARIANTS: {},
}));

import { GET } from "@/app/api/search/route";
import {
  searchPharmaceuticals,
  getNaturalRemediesForPharmaceutical,
  generateRemedyMappingsForPharmaceutical,
  upsertPharmaceutical,
  saveSearchHistory,
} from "@/lib/db";
import { trackUserEventSafe } from "@/lib/analytics/user-events";
import { searchFdaDrugs } from "@/lib/openFDA";
import { fuzzySearch } from "@/lib/fuzzy-search";
import { known, unknown } from "@/lib/outcome";

type SearchPharmaceuticalsResult = Awaited<
  ReturnType<typeof searchPharmaceuticals>
>;
type SearchRemediesResult = Awaited<
  ReturnType<typeof getNaturalRemediesForPharmaceutical>
>;
type UpsertPharmaceuticalResult = Awaited<
  ReturnType<typeof upsertPharmaceutical>
>;
type FuzzySearchResult = ReturnType<typeof fuzzySearch>;

describe("GET /api/search", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    afterTasks.length = 0;
  });

  // A write left running after the response is frozen with the function on
  // Vercel: its database connect then times out when the instance next wakes.
  // after() is what keeps the function alive until the writes finish.
  it("hands the search history and analytics writes to after()", async () => {
    vi.mocked(searchPharmaceuticals).mockResolvedValue([]);
    vi.mocked(searchFdaDrugs).mockResolvedValue(known([]));
    vi.mocked(fuzzySearch).mockReturnValue([]);

    await GET(
      new NextRequest("http://localhost:3000/api/search?query=aspirin"),
    );

    expect(afterTasks).toHaveLength(1);
    expect(saveSearchHistory).not.toHaveBeenCalled();
    expect(trackUserEventSafe).not.toHaveBeenCalled();

    await afterTasks[0]!();

    expect(saveSearchHistory).toHaveBeenCalledTimes(1);
    expect(trackUserEventSafe).toHaveBeenCalledTimes(1);
  });

  describe("Query Parameter Validation", () => {
    it("should return 400 when query parameter is missing", async () => {
      const request = new NextRequest("http://localhost:3000/api/search");
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data).toHaveProperty("error");
      // When query param is missing, it will be null and fail with "must be a string"
      expect(data.error.message).toMatch(/string|empty/i);
    });

    it("should return 400 when query parameter is empty", async () => {
      const request = new NextRequest(
        "http://localhost:3000/api/search?query=",
      );
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data).toHaveProperty("error");
    });

    it("should accept valid query parameters", async () => {
      vi.mocked(searchPharmaceuticals).mockResolvedValue([]);
      vi.mocked(searchFdaDrugs).mockResolvedValue(known([]));
      vi.mocked(fuzzySearch).mockReturnValue([]);

      const request = new NextRequest(
        "http://localhost:3000/api/search?query=ibuprofen",
      );
      const response = await GET(request);

      expect(response.status).toBe(200);
    });
  });

  describe("Database Search (Tier 1)", () => {
    it("should return remedies from database when pharmaceutical is found", async () => {
      const mockPharmaceutical = {
        id: "1",
        fdaId: "test-fda-id",
        name: "Ibuprofen",
        description: "Pain reliever",
        category: "Pain Reliever",
        ingredients: ["Ibuprofen"],
        benefits: ["Pain relief", "Anti-inflammatory"],
        usage: "Take with food",
        warnings: "Do not exceed recommended dose",
        interactions: "May interact with blood thinners",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const mockRemedies = [
        {
          id: "remedy-1",
          name: "Turmeric",
          description: "Natural anti-inflammatory",
          category: "Spice",
          imageUrl: "https://example.com/turmeric.jpg",
          matchingNutrients: ["Curcumin"],
          similarityScore: 0.85,
        },
      ];

      vi.mocked(searchPharmaceuticals).mockResolvedValue([mockPharmaceutical]);
      vi.mocked(getNaturalRemediesForPharmaceutical).mockResolvedValue(
        mockRemedies as SearchRemediesResult,
      );

      const request = new NextRequest(
        "http://localhost:3000/api/search?query=ibuprofen",
      );
      const response = await GET(request);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.success).toBe(true);
      expect(Array.isArray(json.data.remedies)).toBe(true);
      expect(json.data.remedies.length).toBeGreaterThan(0);
      expect(json.data.remedies[0]).toHaveProperty("name", "Turmeric");
      // Not a refusal: the policy had nothing to say about this drug.
      expect(json.data.refused).toBeUndefined();
      expect(searchPharmaceuticals).toHaveBeenCalledWith("ibuprofen");
      expect(getNaturalRemediesForPharmaceutical).toHaveBeenCalledWith("1");
    });

    it("should handle database returning no results and fallback to FDA API", async () => {
      vi.mocked(searchPharmaceuticals).mockResolvedValue([]);
      vi.mocked(searchFdaDrugs).mockResolvedValue(
        known([
          {
            id: "fda-1",
            fdaId: "fda-test",
            name: "Aspirin",
            description: "Pain reliever",
            category: "Pain Reliever",
            ingredients: ["Aspirin"],
            benefits: ["Pain relief"],
          },
        ]),
      );
      vi.mocked(fuzzySearch).mockReturnValue([]);
      // The cache-back must succeed: remedy mappings are keyed on the
      // persisted row, so a failed write is a failure to answer.
      vi.mocked(upsertPharmaceutical).mockResolvedValue({
        id: "cached-1",
      } as UpsertPharmaceuticalResult);

      const request = new NextRequest(
        "http://localhost:3000/api/search?query=aspirin",
      );
      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(searchPharmaceuticals).toHaveBeenCalled();
      expect(searchFdaDrugs).toHaveBeenCalled();
    });
  });

  describe("OpenFDA API Search (Tier 2)", () => {
    it("should use FDA API when database has no results", async () => {
      // Without this the bare fuzzySearch mock returns undefined, and
      // findDemoRemedies throws on `matched[0]` — a 500, not a 200. The test
      // only passed because an earlier one left a mockReturnValue behind, so
      // in isolation it failed.
      vi.mocked(fuzzySearch).mockReturnValue([]);
      vi.mocked(searchPharmaceuticals).mockResolvedValue([]);
      vi.mocked(searchFdaDrugs).mockResolvedValue(
        known([
          {
            id: "fda-1",
            fdaId: "fda-test-id",
            name: "Melatonin",
            description: "Sleep aid",
            category: "Sleep Aid",
            ingredients: ["Melatonin"],
            benefits: ["Sleep regulation"],
          },
        ]),
      );
      vi.mocked(upsertPharmaceutical).mockResolvedValue({
        id: "cached-1",
      } as UpsertPharmaceuticalResult);

      const request = new NextRequest(
        "http://localhost:3000/api/search?query=melatonin",
      );
      const response = await GET(request);

      expect(searchFdaDrugs).toHaveBeenCalledWith("melatonin");
      expect(response.status).toBe(200);
    });

    it("should cache FDA results in database", async () => {
      const fdaDrug = {
        id: "fda-1",
        fdaId: "fda-cache-test",
        name: "Vitamin D",
        description: "Vitamin supplement",
        category: "Vitamin",
        ingredients: ["Vitamin D3"],
        benefits: ["Bone health"],
      };

      vi.mocked(searchPharmaceuticals).mockResolvedValue([]);
      vi.mocked(searchFdaDrugs).mockResolvedValue(known([fdaDrug]));
      vi.mocked(upsertPharmaceutical).mockResolvedValue(
        {} as UpsertPharmaceuticalResult,
      );

      const request = new NextRequest(
        "http://localhost:3000/api/search?query=vitamin-d",
      );
      await GET(request);

      expect(upsertPharmaceutical).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Vitamin D",
          fdaId: "fda-cache-test",
        }),
      );
    });
  });

  describe("Mock Data Fallback (Tier 3)", () => {
    it("should use fuzzy search on mock data when database and FDA fail", async () => {
      vi.mocked(searchPharmaceuticals).mockResolvedValue([]);
      vi.mocked(searchFdaDrugs).mockResolvedValue(known([]));
      // Return a properly structured pharmaceutical object
      vi.mocked(fuzzySearch).mockReturnValue([
        {
          id: "1",
          fdaId: "mock-1",
          name: "Vitamin D3 Supplement",
          description: "Helps with calcium absorption",
          category: "Vitamin Supplement",
          ingredients: ["Vitamin D3", "Calcium"],
          benefits: ["Bone health"],
          similarityScore: 0.8,
          searchText: "Vitamin D3 Supplement",
        } as FuzzySearchResult[number],
      ]);

      const request = new NextRequest(
        "http://localhost:3000/api/search?query=unknown-drug",
      );
      const response = await GET(request);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.success).toBe(true);
      expect(fuzzySearch).toHaveBeenCalled();
      expect(Array.isArray(json.data.remedies)).toBe(true);
    });

    it("should return empty array when all search tiers fail", async () => {
      vi.mocked(searchPharmaceuticals).mockResolvedValue([]);
      vi.mocked(searchFdaDrugs).mockResolvedValue(known([]));
      vi.mocked(fuzzySearch).mockReturnValue([]);

      const request = new NextRequest(
        "http://localhost:3000/api/search?query=nonexistent",
      );
      const response = await GET(request);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.success).toBe(true);
      expect(Array.isArray(json.data.remedies)).toBe(true);
      expect(json.data.remedies.length).toBe(0);
      // An honest empty result, not a policy refusal.
      expect(json.data.refused).toBeUndefined();
    });
  });

  describe("Policy Refusals", () => {
    it("serializes the refusal rather than an empty list", async () => {
      // Anticoagulants and SSRIs carry no mappings on purpose. Shipping that
      // as `[]` reads as "there are no natural remedies for warfarin", which
      // is the confusion the mapping policy exists to prevent.
      vi.mocked(searchPharmaceuticals).mockResolvedValue(
        fromAny([
          {
            id: "p-warfarin",
            fdaId: "fda-w",
            name: "Warfarin",
            description: "",
            category: "Anticoagulant",
            ingredients: ["warfarin sodium"],
            benefits: [],
          },
        ]),
      );
      vi.mocked(getNaturalRemediesForPharmaceutical).mockResolvedValue([]);
      vi.mocked(generateRemedyMappingsForPharmaceutical).mockResolvedValue(
        fromAny({
          kind: "unknown",
          reason: "never-mapped",
          message:
            "Warfarin is an anticoagulant; even a supportive addition alters bleeding risk.",
        }),
      );

      const request = new NextRequest(
        "http://localhost:3000/api/search?query=warfarin",
      );
      const response = await GET(request);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data.remedies).toEqual([]);
      expect(json.data.refused).toEqual({
        reason: "never-mapped",
        message:
          "Warfarin is an anticoagulant; even a supportive addition alters bleeding risk.",
      });
    });
  });

  describe("Query Processing", () => {
    it("should handle queries with common suffixes", async () => {
      vi.mocked(searchPharmaceuticals).mockResolvedValue([]);
      vi.mocked(searchFdaDrugs).mockResolvedValue(known([]));
      vi.mocked(fuzzySearch).mockReturnValue([]);

      const request = new NextRequest(
        "http://localhost:3000/api/search?query=ibuprofen+tablet",
      );
      await GET(request);

      // Should call searchPharmaceuticals with processed query (suffix removed)
      expect(searchPharmaceuticals).toHaveBeenCalled();
    });

    it("should normalize query case", async () => {
      vi.mocked(searchPharmaceuticals).mockResolvedValue([]);
      vi.mocked(searchFdaDrugs).mockResolvedValue(known([]));
      vi.mocked(fuzzySearch).mockReturnValue([]);

      const request = new NextRequest(
        "http://localhost:3000/api/search?query=IBUPROFEN",
      );
      await GET(request);

      expect(searchPharmaceuticals).toHaveBeenCalledWith("ibuprofen");
    });

    it("should handle spelling variants", async () => {
      vi.mocked(searchPharmaceuticals).mockResolvedValue([]);
      vi.mocked(searchFdaDrugs).mockResolvedValue(known([]));
      vi.mocked(fuzzySearch).mockReturnValue([]);

      const request = new NextRequest(
        "http://localhost:3000/api/search?query=ibuprofin",
      );
      await GET(request);

      // Should normalize spelling variants
      expect(searchPharmaceuticals).toHaveBeenCalled();
    });
  });

  describe("Error Handling", () => {
    it("reports a database outage rather than an empty result", async () => {
      vi.mocked(searchPharmaceuticals).mockRejectedValue(
        new Error("Database error"),
      );
      vi.mocked(searchFdaDrugs).mockResolvedValue(known([]));
      vi.mocked(fuzzySearch).mockReturnValue([]);

      const request = new NextRequest(
        "http://localhost:3000/api/search?query=test",
      );
      const response = await GET(request);
      const json = await response.json();

      // This used to return 200 with an empty list, which a user reads as
      // "there are no natural remedies for this drug".
      expect(response.status).toBe(503);
      expect(json.success).toBe(false);
      expect(json.error.code).toBe("SERVICE_UNAVAILABLE");
    });

    it("reports an OpenFDA outage the same way it reports a database one", async () => {
      vi.mocked(searchPharmaceuticals).mockResolvedValue([]);
      vi.mocked(searchFdaDrugs).mockRejectedValue(new Error("FDA API error"));
      vi.mocked(fuzzySearch).mockReturnValue([]);

      const request = new NextRequest(
        "http://localhost:3000/api/search?query=test",
      );
      const response = await GET(request);
      const json = await response.json();

      expect(response.status).toBe(503);
      expect(json.success).toBe(false);
      expect(json).toHaveProperty("error");
    });

    // The case above drives a fake that throws. The real searchFdaDrugs never
    // did — it returned [] — so this route answered an outage with 200 and an
    // empty list, which the page renders as "No results found." It now states
    // its unavailability as a value, and this is that shape.
    it("reports a stated OpenFDA outage as 503, not as an empty result", async () => {
      vi.mocked(searchPharmaceuticals).mockResolvedValue([]);
      vi.mocked(searchFdaDrugs).mockResolvedValue(
        unknown("unavailable", "FDA unreachable"),
      );
      vi.mocked(fuzzySearch).mockReturnValue([]);

      const request = new NextRequest(
        "http://localhost:3000/api/search?query=test",
      );
      const response = await GET(request);
      const json = await response.json();

      expect(response.status).toBe(503);
      expect(json.success).toBe(false);
      expect(json.error.code).toBe("SERVICE_UNAVAILABLE");
    });

    it("reports a synchronous database throw as unavailable too", async () => {
      vi.mocked(searchPharmaceuticals).mockImplementation(() => {
        throw new Error("Unexpected error");
      });
      vi.mocked(searchFdaDrugs).mockResolvedValue(known([]));
      vi.mocked(fuzzySearch).mockReturnValue([]);

      const request = new NextRequest(
        "http://localhost:3000/api/search?query=test",
      );
      const response = await GET(request);
      const json = await response.json();

      expect(response.status).toBe(503);
      expect(json.success).toBe(false);
      expect(json).toHaveProperty("error");
    });
  });

  describe("Response Format", () => {
    it("should return array of remedy objects with correct structure", async () => {
      const mockRemedy = {
        id: "remedy-1",
        name: "Ginger",
        description: "Natural remedy",
        category: "Root",
        imageUrl: "https://example.com/ginger.jpg",
        matchingNutrients: ["Gingerol"],
        similarityScore: 0.9,
      };

      vi.mocked(searchPharmaceuticals).mockResolvedValue([
        fromPartial<SearchPharmaceuticalsResult[number]>({
          id: "1",
          name: "Test",
          category: "Test",
          ingredients: [],
          benefits: [],
        }),
      ]);
      vi.mocked(getNaturalRemediesForPharmaceutical).mockResolvedValue([
        mockRemedy,
      ] as SearchRemediesResult);

      const request = new NextRequest(
        "http://localhost:3000/api/search?query=test",
      );
      const response = await GET(request);
      const json = await response.json();

      expect(json.success).toBe(true);
      expect(Array.isArray(json.data.remedies)).toBe(true);
      expect(json.data.remedies[0]).toHaveProperty("id");
      expect(json.data.remedies[0]).toHaveProperty("name");
      expect(json.data.remedies[0]).toHaveProperty("description");
      expect(json.data.remedies[0]).toHaveProperty("category");
      expect(json.data.remedies[0]).toHaveProperty("similarityScore");
    });

    it("should include metadata in response", async () => {
      vi.mocked(searchPharmaceuticals).mockResolvedValue([]);
      vi.mocked(searchFdaDrugs).mockResolvedValue(known([]));
      vi.mocked(fuzzySearch).mockReturnValue([]);

      const request = new NextRequest(
        "http://localhost:3000/api/search?query=test",
      );
      const response = await GET(request);
      const json = await response.json();

      expect(json.success).toBe(true);
      expect(json).toHaveProperty("metadata");
      expect(json.metadata).toHaveProperty("total");
      expect(json.metadata).toHaveProperty("processingTime");
      expect(json.metadata).toHaveProperty("apiVersion");
    });
  });
});
