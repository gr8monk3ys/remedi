/**
 * The public-route allowlist, checked against the routes that actually exist.
 *
 * `(.*)` in path-to-regexp binds to the preceding characters, not to a path
 * segment. So `/api/health(.*)` silently also matched `/api/health-profile`,
 * putting an endpoint that returns someone's health profile into the list of
 * routes Clerk does not protect. It was not exploitable — that route checks
 * auth itself — but the middleware layer was gone and nothing reported it.
 *
 * This walks every real route against every pattern, so the next over-broad
 * entry fails here instead of being discovered later.
 */

import { describe, it, expect } from "vitest";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import {
  PUBLIC_ROUTE_PATTERNS,
  SIGNED_IN_ROUTE_PATTERNS,
} from "@/lib/public-routes";

// Next bundles path-to-regexp without type declarations. Using the same
// implementation Clerk's createRouteMatcher uses matters here — the whole
// point is to test the real matching semantics, not an approximation.
const { pathToRegexp } = createRequire(import.meta.url)(
  "next/dist/compiled/path-to-regexp",
) as { pathToRegexp: (p: string) => { regexp?: RegExp } | RegExp };

/** Every API route path that exists, with dynamic segments normalised. */
function apiRoutes(dir = "app/api", acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) apiRoutes(full, acc);
    else if (entry === "route.ts") {
      acc.push(full.replace(/^app/, "").replace(/\/route\.ts$/, ""));
    }
  }
  return acc;
}

/**
 * Every page path that exists, as a URL a visitor could type: route groups
 * dropped, dynamic and catch-all segments replaced by a sample value.
 */
function pageRoutes(dir = "app", acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry !== "api") pageRoutes(full, acc);
    } else if (entry === "page.tsx") {
      const path = full
        .replace(/^app/, "")
        .replace(/\/page\.tsx$/, "")
        .replace(/\/\([^)]+\)/g, "")
        .replace(/\[\[\.\.\.[^\]]+\]\]/g, "")
        .replace(/\[[^\]]+\]/g, "x")
        .replace(/\/$/, "");
      acc.push(path || "/");
    }
  }
  return acc;
}

const matches = (pattern: string, path: string): boolean => {
  const compiled = pathToRegexp(pattern) as { regexp?: RegExp } | RegExp;
  const re = (compiled as { regexp?: RegExp }).regexp ?? (compiled as RegExp);
  return re.test(path);
};

/** Routes that must never be reachable without Clerk protecting them. */
const MUST_BE_PROTECTED = [
  "/api/health-profile",
  "/api/journal",
  "/api/medication-cabinet",
  "/api/reports",
  "/api/account/export",
  "/api/admin/users/x",
  "/api/admin/subscriptions/x",
  "/api/checkout",
  "/api/billing-portal",
  "/api/trial/start",
];

/**
 * Pages that MUST stay public. Dropping one is as dangerous as adding one:
 * removing `/sign-in(.*)` makes the sign-in page require sign-in, which is an
 * infinite redirect — the whole app becomes unreachable for signed-out users.
 * That is exactly what happened when this list was first extracted.
 */
const MUST_BE_PUBLIC = [
  "/",
  "/sign-in",
  "/sign-in/factor-one",
  "/sign-up",
  "/pricing",
  "/about",
  "/faq",
  "/legal/privacy",
  "/contribute",
  "/robots.txt",
  "/sitemap.xml",
  // app/layout.tsx declares manifest: "/manifest.json". The middleware matcher
  // excludes `.js` but not `.json`, so without an allowlist entry it 307s to
  // /sign-in for every signed-out visitor — breaking PWA install and adding a
  // failed request to the critical path of every page load.
  "/manifest.json",
  "/llms.txt",
  // The homepage demo video. `.mp4` is not in the matcher's static-file
  // exclusions, so without an allowlist entry signed-out visitors (everyone
  // on the homepage) would get a sign-in redirect instead of the video.
  "/videos/remedi-demo.mp4",
  "/videos/remedi-demo.vtt",
];

describe("public route allowlist", () => {
  it.each(MUST_BE_PUBLIC)("keeps %s reachable without auth", (route) => {
    const matching = PUBLIC_ROUTE_PATTERNS.filter((p) => matches(p, route));
    expect(matching.length).toBeGreaterThan(0);
  });

  it.each(MUST_BE_PROTECTED)("does not expose %s", (route) => {
    const matching = PUBLIC_ROUTE_PATTERNS.filter((p) => matches(p, route));
    expect(matching).toEqual([]);
  });

  it("every pattern matches at least one real route", () => {
    // A pattern matching nothing is either a typo or a leftover, and either
    // way it is a claim about the app that is no longer true.
    const routes = apiRoutes();
    const apiPatterns = PUBLIC_ROUTE_PATTERNS.filter((p) =>
      p.startsWith("/api/"),
    );
    const dead = apiPatterns.filter(
      (p) => !routes.some((r) => matches(p, r.replace(/\[[^\]]+\]/g, "x"))),
    );
    expect(dead).toEqual([]);
  });
});

/**
 * A wrong or made-up address used to show the sign-in page with status 200:
 * every path the allowlist did not name went through Clerk's protect(), so
 * /no-such-page asked a stranger to sign in instead of saying it does not
 * exist. Now only paths that really need an account are protected, and
 * anything else reaches Next, which renders app/not-found.tsx with a 404.
 */
describe("signed-in-only routes", () => {
  const matchesAny = (patterns: readonly string[], path: string): boolean =>
    patterns.some((p) => matches(p, path));

  it.each([
    "/dashboard",
    "/dashboard/journal",
    "/dashboard/journal/x",
    "/dashboard/reports/x",
    "/admin",
    "/admin/users",
    "/billing",
    "/user-profile",
    "/user-profile/security",
    "/api/journal",
    "/api/health-profile",
    "/api/admin/users/x",
  ])("still sends %s to sign-in", (route) => {
    expect(matchesAny(SIGNED_IN_ROUTE_PATTERNS, route)).toBe(true);
    expect(matchesAny(PUBLIC_ROUTE_PATTERNS, route)).toBe(false);
  });

  it.each([
    "/no-such-page",
    "/this/does/not/exist",
    "/dashboardx",
    "/adminx",
    "/billing-old",
    "/remedies",
  ])("lets the unknown path %s through to the 404 page", (route) => {
    expect(matchesAny(SIGNED_IN_ROUTE_PATTERNS, route)).toBe(false);
    expect(matchesAny(PUBLIC_ROUTE_PATTERNS, route)).toBe(false);
  });

  it("names every page as either public or signed-in-only", () => {
    // A new page missing from both lists would be served without the
    // middleware's sign-in check. It must be listed on purpose.
    const unlisted = pageRoutes().filter(
      (route) =>
        !matchesAny(PUBLIC_ROUTE_PATTERNS, route) &&
        !matchesAny(SIGNED_IN_ROUTE_PATTERNS, route),
    );
    expect(unlisted).toEqual([]);
  });

  it("protects every API route the allowlist does not open", () => {
    const unprotected = apiRoutes()
      .map((r) => r.replace(/\[[^\]]+\]/g, "x"))
      .filter(
        (route) =>
          !matchesAny(PUBLIC_ROUTE_PATTERNS, route) &&
          !matchesAny(SIGNED_IN_ROUTE_PATTERNS, route),
      );
    expect(unprotected).toEqual([]);
  });
});
