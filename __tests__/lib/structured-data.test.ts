import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  LORENZO_PERSON,
  generateOrganizationSchema,
  generateWebApplicationSchema,
  generateWebSiteSchema,
} from "@/lib/structured-data";
import { PLANS } from "@/lib/stripe-config";

const CANONICAL = "https://remedi.lscaturchio.xyz";

describe("structured data", () => {
  const saved = process.env.NEXT_PUBLIC_APP_URL;
  beforeEach(() => {
    process.env.NEXT_PUBLIC_APP_URL = "https://remedi.vivancedata.com";
  });
  afterEach(() => {
    if (saved === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = saved;
  });

  it("uses the canonical host whatever the app URL is", () => {
    expect(generateOrganizationSchema().url).toBe(CANONICAL);
    expect(generateWebSiteSchema().url).toBe(CANONICAL);
    expect(generateOrganizationSchema().logo).toBe(`${CANONICAL}/apple-icon`);
    expect(generateWebSiteSchema().potentialAction.target.urlTemplate).toBe(
      `${CANONICAL}/?q={search_term_string}`,
    );
  });

  it("describes the maker as the shared Person entity", () => {
    expect(LORENZO_PERSON).toEqual({
      "@type": "Person",
      "@id": "https://lscaturchio.xyz/#person",
      name: "Lorenzo Scaturchio",
      url: "https://lscaturchio.xyz",
      sameAs: [
        "https://github.com/gr8monk3ys",
        "https://linkedin.com/in/lorenzo-scaturchio",
      ],
    });
    expect(generateOrganizationSchema().founder).toEqual(LORENZO_PERSON);
  });

  it("describes the app with its real plan prices and its maker", () => {
    const app = generateWebApplicationSchema();
    expect(app).toMatchObject({
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "Remedi",
      url: CANONICAL,
      applicationCategory: "HealthApplication",
      operatingSystem: "Web",
      creator: { "@id": "https://lscaturchio.xyz/#person" },
    });
    expect(app.offers).toEqual(
      [PLANS.free, PLANS.basic, PLANS.premium].map((plan) => ({
        "@type": "Offer",
        name: plan.name,
        price: String(plan.price),
        priceCurrency: "USD",
      })),
    );
    expect(JSON.stringify(app)).not.toMatch(/aggregateRating|review/i);
  });
});
