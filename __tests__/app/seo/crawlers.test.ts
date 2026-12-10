/**
 * What search engines and AI answer engines are told about the site.
 *
 * Remedi is served at remedi.lscaturchio.xyz and remedi.vivancedata.com. The
 * canonical host is remedi.lscaturchio.xyz, whatever NEXT_PUBLIC_APP_URL says,
 * so the twin never competes with it in an index.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    naturalRemedy: {
      findMany: vi.fn(async () => [
        { id: "turmeric", updatedAt: new Date("2026-11-01T00:00:00Z") },
      ]),
    },
  },
}));
vi.mock("@/lib/logger", () => {
  const stub = { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() };
  return { logger: stub, createLogger: () => stub };
});

import robots from "@/app/robots";
import { PLANS } from "@/lib/stripe-config";
import { metadata as maintenanceMetadata } from "@/app/maintenance/page";
import sitemap from "@/app/sitemap";

const CANONICAL = "https://remedi.lscaturchio.xyz";

// Answer engines (ChatGPT search, Claude, Perplexity, Gemini, Copilot, Apple,
// DuckDuckGo, Amazon, Mistral) fetch pages through these agents.
const AI_AGENTS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "Claude-SearchBot",
  "Claude-User",
  "ClaudeBot",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "Bingbot",
  "DuckAssistBot",
  "Amzn-SearchBot",
  "MistralAI-User",
];

const rules = () => {
  const { rules } = robots();
  return Array.isArray(rules) ? rules : [rules];
};

describe("crawler surfaces", () => {
  const saved = process.env.NEXT_PUBLIC_APP_URL;
  beforeEach(() => {
    process.env.NEXT_PUBLIC_APP_URL = "https://remedi.vivancedata.com";
  });
  afterEach(() => {
    if (saved === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = saved;
  });

  it("robots.txt points at the sitemap on the canonical host", () => {
    expect(robots().sitemap).toBe(`${CANONICAL}/sitemap.xml`);
  });

  it("robots.txt blocks no crawler from the whole site", () => {
    for (const rule of rules()) {
      expect([] as string[]).toEqual(
        ([] as string[]).concat(rule.disallow ?? []).filter((p) => p === "/"),
      );
    }
  });

  it.each(AI_AGENTS)(
    "robots.txt has an allow group for %s that repeats the private paths",
    (agent) => {
      const star = rules().find((rule) => rule.userAgent === "*");
      const group = rules().find((rule) =>
        ([] as string[]).concat(rule.userAgent ?? []).includes(agent),
      );
      expect(group).toMatchObject({ allow: "/", disallow: star?.disallow });
    },
  );

  it("robots.txt keeps signed-in areas out", () => {
    const star = rules().find((rule) => rule.userAgent === "*");
    expect(star?.disallow).toEqual(
      expect.arrayContaining(["/api/", "/admin/", "/dashboard/"]),
    );
  });

  it("the sitemap lists the public pages and remedies on the canonical host", async () => {
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls).toEqual(
      expect.arrayContaining([
        CANONICAL,
        `${CANONICAL}/interactions`,
        `${CANONICAL}/compare`,
        `${CANONICAL}/pricing`,
        `${CANONICAL}/faq`,
        `${CANONICAL}/about`,
        `${CANONICAL}/legal/disclaimer`,
        `${CANONICAL}/remedy/turmeric`,
      ]),
    );
    expect(new Set(urls.map((url) => new URL(url).origin))).toEqual(
      new Set([CANONICAL]),
    );
  });

  it("keeps the maintenance page out of the index", () => {
    expect(maintenanceMetadata.robots).toMatchObject({ index: false });
  });

  it("llms.txt names the canonical host and the maker", () => {
    const text = readFileSync(join(process.cwd(), "public/llms.txt"), "utf8");
    expect(text).not.toContain("vivancedata");
    expect(text).toContain(`(${CANONICAL}/interactions)`);
    expect(text).toContain(
      "Made by Lorenzo Scaturchio (https://lscaturchio.xyz)",
    );
    expect(text).toMatch(/not medical advice/i);
  });

  it("llms.txt quotes the prices the pricing page charges", () => {
    const text = readFileSync(join(process.cwd(), "public/llms.txt"), "utf8");
    const usd = (amount: number) => "$" + amount.toFixed(2);
    for (const plan of [PLANS.basic, PLANS.premium]) {
      expect(text).toContain(
        `- ${plan.name}: ${usd(plan.price)} a month, or ${usd(plan.yearlyPrice)} a year.`,
      );
    }
    expect(text).toContain(
      `- Free: ${PLANS.free.limits.searchesPerDay} searches a day.`,
    );
  });
});
