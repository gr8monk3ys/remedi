/**
 * Structured Data (JSON-LD) Generation Utilities
 *
 * Generates schema.org structured data for SEO and rich snippets.
 * @see https://schema.org/
 * @see https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data
 */

import { PLANS } from "./stripe-config";
import type { DetailedRemedy } from "./types";
import { PRODUCTION_URL } from "./url";

const DESCRIPTION =
  "Evidence-rated information on natural remedies and how they relate to and interact with pharmaceutical drugs and supplements.";

/** The maker, as the same Person entity (same @id) on every one of his sites. */
export const LORENZO_PERSON = {
  "@type": "Person",
  "@id": "https://lscaturchio.xyz/#person",
  name: "Lorenzo Scaturchio",
  url: "https://lscaturchio.xyz",
  sameAs: [
    "https://github.com/gr8monk3ys",
    "https://linkedin.com/in/lorenzo-scaturchio",
  ],
};

/**
 * Organization schema for Remedi
 */
export function generateOrganizationSchema() {
  const baseUrl = PRODUCTION_URL;

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Remedi",
    url: baseUrl,
    // /logo.png never existed; /apple-icon is the 180px PNG app/apple-icon.tsx serves.
    logo: `${baseUrl}/apple-icon`,
    description: DESCRIPTION,
    founder: LORENZO_PERSON,
  };
}

/**
 * WebApplication schema for the homepage. Offers come from PLANS, so the
 * prices here are the ones the pricing page charges.
 */
export function generateWebApplicationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Remedi",
    url: PRODUCTION_URL,
    description: DESCRIPTION,
    applicationCategory: "HealthApplication",
    operatingSystem: "Web",
    offers: [PLANS.free, PLANS.basic, PLANS.premium].map((plan) => ({
      "@type": "Offer",
      name: plan.name,
      price: String(plan.price),
      priceCurrency: "USD",
    })),
    creator: { "@id": LORENZO_PERSON["@id"] },
  };
}

/**
 * WebSite schema for the homepage
 */
export function generateWebSiteSchema() {
  const baseUrl = PRODUCTION_URL;

  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Remedi",
    url: baseUrl,
    description:
      "Evidence-rated information on natural remedies and how they relate to and interact with pharmaceutical drugs and supplements.",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        // The home search runs ?q= on arrival (components/search/index.tsx).
        urlTemplate: `${baseUrl}/?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

/**
 * MedicalWebPage schema for remedy detail pages
 */
export function generateRemedySchema(remedy: DetailedRemedy) {
  const baseUrl = PRODUCTION_URL;

  return {
    "@context": "https://schema.org",
    "@type": "MedicalWebPage",
    name: remedy.name,
    url: `${baseUrl}/remedy/${remedy.id}`,
    description: remedy.description,
    image: remedy.imageUrl,
    mainEntity: {
      "@type": "MedicalEntity",
      name: remedy.name,
      description: remedy.description,
      code: {
        "@type": "MedicalCode",
        codingSystem: "Natural Remedy",
      },
    },
    about: {
      "@type": "Thing",
      name: remedy.category,
      description: remedy.description,
    },
    ...(remedy.references &&
      remedy.references.length > 0 && {
        citation: remedy.references.map((ref) => ({
          "@type": "CreativeWork",
          name: ref.title,
          url: ref.url,
        })),
      }),
    medicalAudience: {
      "@type": "MedicalAudience",
      audienceType: "Patient",
    },
    datePublished: new Date().toISOString(),
    inLanguage: "en-US",
  };
}

/**
 * BreadcrumbList schema for navigation
 */
export function generateBreadcrumbSchema(
  items: Array<{ name: string; url: string }>,
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/**
 * Helper function to inject structured data into page head
 * @param schema - The schema object to inject
 * @returns Script tag content
 */
export function injectStructuredData(schema: object) {
  return {
    __html: JSON.stringify(schema),
  };
}
