import {
  Prisma,
  PrismaClient,
  SubscriptionPlan,
  UserRole,
} from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import {
  pharmaceuticals,
  remedyMappings,
  seededNaturalRemedies,
} from "./seed-data/index.ts";
import { seedInteractions } from "./seeds/interactions.ts";
import type { ProcessedDrug } from "../lib/types.ts";
import {
  buildRemedyMappingsFor,
  certifyCuratedMapping,
  FORBIDDING_INTERACTIONS_QUERY,
  forbiddenRemedyGroupsFor,
  toPolicyIdentity,
  type RemedyMatchCandidate,
} from "../lib/remedy-matcher.ts";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is required for seeding.");
}

const pool = new Pool({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

// Batch size for database operations
const BATCH_SIZE = 50;
const SHOULD_RESET = process.env.SEED_RESET === "true";

/**
 * Whether to seed demo fixtures alongside the catalogue.
 *
 * The catalogue — Pharmaceuticals, Natural Remedies, Remedy Mappings and Drug
 * Interactions — is the product's own data. It is idempotent and every write
 * passes the safety policy, so it is safe to re-apply anywhere, production
 * included.
 *
 * What follows it is not: five users on subscription plans, their search
 * history and favourites, and the analytics events behind the dashboards.
 * Against a real database those are fake users and fake metrics. So this
 * defaults to off and the workflows that want fixtures ask for them.
 */
const SHOULD_SEED_DEMO = process.env.SEED_DEMO === "true";

const DEFAULT_DEMO_EMAIL = "demo@remedi.local";
const REQUIRED_REMEDY_SAMPLE_SIZE = 72;

type DemoUserSeed = {
  email: string;
  name: string;
  role: UserRole;
  plan: SubscriptionPlan;
  status: string;
  interval: string | null;
  categories: string[];
  goals: string[];
  allergies: string[];
  conditions: string[];
  dietaryPrefs: string[];
  /** Remedies to put first, so the demo account shows familiar names. */
  featuredRemedies?: string[];
};

/** Plain-language notes, so journal entries read like a real person's. */
const JOURNAL_NOTES = [
  // Pairs, one per featured remedy, in featuredRemedies order.
  "Fell asleep faster and woke up once instead of three times.",
  "Slept well, but a little groggy until about 9.",
  "Less stiffness after my morning walk.",
  "Knees felt better on the stairs today.",
  "Felt calmer through the afternoon meetings.",
  "No change yet. Giving it another week before I judge it.",
  "Settled my stomach after a late dinner.",
  "Fell asleep before 11 for the first time this week.",
];

function daysAgo(days: number): Date {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return date;
}

function parseSeedArray(value: string | string[] | null | undefined): string[] {
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value !== "string" || value.length === 0) {
    return [];
  }
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((v) => typeof v === "string")
      : [];
  } catch {
    return value.trim() ? [value.trim()] : [];
  }
}

function isLikelyUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

// https://www.crossref.org/blog/dois-and-matching-regular-expressions/
function extractDoi(value: string): string | null {
  const match = value.match(/\b(10\.\d{4,9}\/[-._;()/:A-Z0-9]+)\b/i);
  return match?.[1] ?? null;
}

function deriveSourceUrlFromReferences(references: string[]): string | null {
  const first = references.find((ref) => typeof ref === "string" && ref.trim());
  if (!first) return null;

  const trimmed = first.trim();
  if (isLikelyUrl(trimmed)) return trimmed;

  const doi = extractDoi(trimmed);
  if (doi) return `https://doi.org/${doi}`;

  // Fallback: make the source clickable via PubMed search.
  return `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(trimmed)}`;
}

async function backfillRemedySourceUrls(): Promise<void> {
  console.log("\nBackfilling remedy source URLs...");

  const missing = await prisma.naturalRemedy.findMany({
    where: { OR: [{ sourceUrl: null }, { sourceUrl: "" }] },
    select: { id: true, references: true },
  });

  if (missing.length === 0) {
    console.log("  All remedies already have source URLs.");
    return;
  }

  let updated = 0;
  for (const row of missing) {
    const refs = parseSeedArray(row.references);
    const derived = deriveSourceUrlFromReferences(refs);
    if (!derived) continue;

    await prisma.naturalRemedy.update({
      where: { id: row.id },
      data: { sourceUrl: derived },
    });
    updated += 1;
  }

  console.log(
    `  Updated ${updated}/${missing.length} remedies missing source URLs.`,
  );
}

/** The host being written to, with any credentials stripped. */
function databaseHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "unparseable DATABASE_URL";
  }
}

async function main(): Promise<void> {
  console.log("Starting database seed...");
  // `.env.local` points DATABASE_URL at the production database, so a seed can
  // reach production from a laptop without anyone meaning it to. Name the
  // target before writing to it.
  console.log(`Target database: ${databaseHost(databaseUrl!)}`);
  console.log(
    `Demo fixtures: ${SHOULD_SEED_DEMO ? "YES (SEED_DEMO=true)" : "no — catalogue only"}`,
  );
  console.log(`Natural remedy entries: ${seededNaturalRemedies.length}`);
  console.log(`Total pharmaceuticals: ${pharmaceuticals.length}`);
  console.log(`Total mappings: ${remedyMappings.length}`);

  // Optional reset mode for local/dev workflows.
  // By default we preserve existing data and rely on createMany(upsert-like) semantics.
  if (SHOULD_RESET) {
    console.log("\nSEED_RESET=true: clearing existing core data...");
    await prisma.naturalRemedyMapping.deleteMany({});
    await prisma.pharmaceutical.deleteMany({});
    await prisma.naturalRemedy.deleteMany({});
    console.log("Existing core data cleared.");
  } else {
    console.log(
      "\nSEED_RESET not set: preserving existing core data and enriching missing rows.",
    );
  }

  // Create pharmaceuticals in batches
  console.log("\nCreating pharmaceuticals...");
  for (let i = 0; i < pharmaceuticals.length; i += BATCH_SIZE) {
    const batch = pharmaceuticals.slice(i, i + BATCH_SIZE);
    await prisma.pharmaceutical.createMany({
      data: batch.map((pharm) => ({
        fdaId: pharm.fdaId || null,
        name: pharm.name,
        description: pharm.description || null,
        category: pharm.category,
        ingredients: parseSeedArray(pharm.ingredients),
        benefits: parseSeedArray(pharm.benefits),
        usage: pharm.usage || null,
        warnings: pharm.warnings || null,
        interactions: pharm.interactions || null,
      })),
      skipDuplicates: true,
    });
    console.log(
      `  Created pharmaceuticals ${i + 1} to ${Math.min(i + BATCH_SIZE, pharmaceuticals.length)}`,
    );
  }
  console.log(`Created ${pharmaceuticals.length} pharmaceuticals.`);

  // Create natural remedies in batches
  console.log("\nCreating natural remedies...");

  // `NaturalRemedy.name` is unique; seed-data/duplicate-remedies.ts refuses a
  // name curated in two places (#116), so every entry here is its own remedy.
  const naturalRemedies = seededNaturalRemedies;

  for (let i = 0; i < naturalRemedies.length; i += BATCH_SIZE) {
    const batch = naturalRemedies.slice(i, i + BATCH_SIZE);
    await prisma.naturalRemedy.createMany({
      data: batch.map((remedy) => {
        const references = parseSeedArray(remedy.references);
        const relatedRemedies = parseSeedArray(remedy.relatedRemedies);
        const explicitSourceUrl =
          "sourceUrl" in remedy && typeof remedy.sourceUrl === "string"
            ? remedy.sourceUrl.trim()
            : "";

        return {
          name: remedy.name,
          description: remedy.description || null,
          category: remedy.category,
          ingredients: parseSeedArray(remedy.ingredients),
          benefits: parseSeedArray(remedy.benefits),
          imageUrl:
            "imageUrl" in remedy && typeof remedy.imageUrl === "string"
              ? remedy.imageUrl
              : null,
          usage: remedy.usage || null,
          dosage: remedy.dosage || null,
          precautions: remedy.precautions || null,
          scientificInfo: remedy.scientificInfo || null,
          references,
          relatedRemedies,
          sourceUrl:
            explicitSourceUrl || deriveSourceUrlFromReferences(references),
          evidenceLevel: remedy.evidenceLevel || null,
        };
      }),
      skipDuplicates: true,
    });
    console.log(
      `  Created remedies ${i + 1} to ${Math.min(i + BATCH_SIZE, naturalRemedies.length)}`,
    );
  }
  // Counted, not assumed: the input length is not what lands.
  const remedyCount = await prisma.naturalRemedy.count();
  console.log(
    `Created ${remedyCount} natural remedies (${naturalRemedies.length} curated entries).`,
  );
  await backfillRemedySourceUrls();

  // Create mappings between pharmaceuticals and natural remedies
  console.log("\nCreating remedy mappings...");

  // First, fetch all pharmaceuticals and remedies for lookup
  const allPharms = await prisma.pharmaceutical.findMany({
    select: {
      id: true,
      name: true,
      genericName: true,
      category: true,
      ingredients: true,
    },
  });
  const allRemedies = await prisma.naturalRemedy.findMany({
    select: { id: true, name: true },
  });

  // Create lookup maps
  const pharmMap = new Map(allPharms.map((p) => [p.name, p]));
  const remedyMap = new Map(allRemedies.map((r) => [r.name, r.id]));

  // The pairs we have recorded as interacting. A curated mapping naming one is
  // dropped: this is where "no magnesium beside ciprofloxacin" actually lives
  // now, sourced from the curated DrugInteraction table at class level rather
  // than from a comment and a test doing exact string equality on one name.
  const curatedForbidden = await resolveForbiddenTerms(allPharms);

  // Filter valid mappings and prepare data
  const validMappings = remedyMappings
    .filter((mapping) => {
      const pharmId = pharmMap.get(mapping.pharmaceuticalName);
      const remedyId = remedyMap.get(mapping.naturalRemedyName);
      if (!pharmId) {
        console.warn(
          `  Warning: Pharmaceutical not found: ${mapping.pharmaceuticalName}`,
        );
        return false;
      }
      if (!remedyId) {
        console.warn(
          `  Warning: Remedy not found: ${mapping.naturalRemedyName}`,
        );
        return false;
      }
      return true;
    })
    .flatMap((mapping) => {
      const pharma = pharmMap.get(mapping.pharmaceuticalName)!;

      // A curated row is typed by a person and was previously written straight
      // through. The same rules that govern generated mappings apply here, and
      // the order they are applied in now lives in the policy rather than
      // being spelled out again at every write site.
      const verdict = certifyCuratedMapping({
        drug: toPolicyIdentity(pharma),
        remedyName: mapping.naturalRemedyName,
        similarityScore: mapping.similarityScore,
        claimedReplacementType: mapping.replacementType,
        forbiddenRemedies: curatedForbidden.get(pharma.id) ?? [],
      });

      const pair = `${mapping.pharmaceuticalName} -> ${mapping.naturalRemedyName}`;

      switch (verdict.kind) {
        case "refused":
          console.warn(
            `  Policy refused a curated mapping: ${pair} (${verdict.message})`,
          );
          return [];
        case "forbidden":
          console.warn(
            `  Recorded interaction forbids a curated mapping: ${pair}`,
          );
          return [];
        case "below-floor":
          console.warn(
            `  Policy dropped a curated mapping under the display floor: ` +
              `${pair} (${verdict.score} < ${verdict.floor})`,
          );
          return [];
        case "demoted":
          console.warn(
            `  Policy demoted a curated mapping: ${pair} ` +
              `(${String(verdict.claimed)} -> ${verdict.replacementType})`,
          );
          break;
        case "accepted":
          break;
      }

      return [
        {
          pharmaceuticalId: pharma.id,
          naturalRemedyId: remedyMap.get(mapping.naturalRemedyName)!,
          similarityScore: mapping.similarityScore,
          matchingNutrients: parseSeedArray(mapping.matchingNutrients),
          replacementType: verdict.replacementType,
        },
      ];
    });

  // Upsert mappings in batches. Curated seed data must overwrite any existing
  // row for the same pair: databases that ran the runtime token-overlap
  // generator hold low-score rows (e.g. 0.13-0.19) for pairs that are now
  // curated, and a create-and-skip-duplicates seed would leave that noise in
  // place forever — the curated mapping would silently never appear.
  let upsertedMappings = 0;

  for (let i = 0; i < validMappings.length; i += BATCH_SIZE) {
    const batch = validMappings.slice(i, i + BATCH_SIZE);

    for (const mapping of batch) {
      await prisma.naturalRemedyMapping.upsert({
        where: {
          pharmaceuticalId_naturalRemedyId: {
            pharmaceuticalId: mapping.pharmaceuticalId,
            naturalRemedyId: mapping.naturalRemedyId,
          },
        },
        create: mapping,
        update: {
          similarityScore: mapping.similarityScore,
          matchingNutrients: mapping.matchingNutrients,
          replacementType: mapping.replacementType,
        },
      });
      upsertedMappings++;
    }

    console.log(
      `  Processed mappings ${i + 1} to ${Math.min(i + BATCH_SIZE, validMappings.length)}`,
    );
  }

  console.log(`Upserted ${upsertedMappings} curated mappings.`);

  await ensureBaselineMappingCoverage();

  // Print summary
  console.log("\n========================================");
  console.log("Seed completed successfully!");
  console.log("========================================");
  console.log(`Pharmaceuticals: ${pharmaceuticals.length}`);
  console.log(`Natural Remedies: ${remedyCount}`);
  console.log(`Mappings: ${upsertedMappings}`);
  console.log("========================================");

  // Seed drug interactions
  await seedInteractions(prisma);

  if (SHOULD_SEED_DEMO) {
    await ensureSubscriptionFeatureData();
  } else {
    console.log(
      "\nSEED_DEMO not set: catalogue only, no demo users or activity.",
    );
  }

  // Print category breakdown
  const categoryCounts = seededNaturalRemedies.reduce(
    (acc, remedy) => {
      acc[remedy.category] = (acc[remedy.category] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  console.log("\nNatural Remedy Categories:");
  Object.entries(categoryCounts)
    .sort((a, b) => b[1] - a[1])
    .forEach(([category, count]) => {
      console.log(`  ${category}: ${count}`);
    });
}

type PharmaIdentity = {
  id: string;
  name: string;
  genericName: string | null;
  category: string;
  ingredients: string[];
};

/**
 * Remedy-side words of the Drug Interactions recorded against each drug.
 *
 * Resolved once for the whole seed: the table is small and both the curated
 * and generated mapping paths need the same answer.
 */
async function resolveForbiddenTerms(
  pharmas: PharmaIdentity[],
): Promise<Map<string, string[][]>> {
  const rows = await prisma.drugInteraction.findMany(
    FORBIDDING_INTERACTIONS_QUERY,
  );

  const byPharma = new Map<string, string[][]>();
  for (const pharma of pharmas) {
    const groups = forbiddenRemedyGroupsFor(toPolicyIdentity(pharma), rows);
    if (groups.length > 0) byPharma.set(pharma.id, groups);
  }
  return byPharma;
}

async function ensureBaselineMappingCoverage(): Promise<void> {
  console.log("\nEnsuring baseline remedy mapping coverage...");

  const MIN_MAPPINGS_PER_PHARMA = 3;
  const MAX_CANDIDATES_PER_PHARMA = 8;

  const [allPharmas, allRemedies, existingPairs] = await Promise.all([
    prisma.pharmaceutical.findMany({
      select: {
        id: true,
        fdaId: true,
        name: true,
        genericName: true,
        description: true,
        category: true,
        ingredients: true,
        benefits: true,
        usage: true,
        warnings: true,
        interactions: true,
      },
    }),
    prisma.naturalRemedy.findMany({
      select: {
        id: true,
        name: true,
        description: true,
        imageUrl: true,
        category: true,
        ingredients: true,
        benefits: true,
        evidenceLevel: true,
      },
    }),
    prisma.naturalRemedyMapping.findMany({
      select: { pharmaceuticalId: true, naturalRemedyId: true },
    }),
  ]);

  const existingByPharma = new Map<string, Set<string>>();
  for (const pair of existingPairs) {
    const set =
      existingByPharma.get(pair.pharmaceuticalId) ?? new Set<string>();
    set.add(pair.naturalRemedyId);
    existingByPharma.set(pair.pharmaceuticalId, set);
  }

  const candidates = allRemedies as RemedyMatchCandidate[];

  const forbiddenTermsByPharma = await resolveForbiddenTerms(allPharmas);

  let created = 0;

  for (const pharma of allPharmas) {
    const mapped = existingByPharma.get(pharma.id) ?? new Set<string>();
    if (mapped.size >= MIN_MAPPINGS_PER_PHARMA) continue;

    const drug: ProcessedDrug = {
      id: pharma.id,
      fdaId: pharma.fdaId || "",
      name: pharma.name,
      genericName: pharma.genericName || undefined,
      description: pharma.description || "",
      category: pharma.category,
      ingredients: pharma.ingredients,
      benefits: pharma.benefits,
      usage: pharma.usage || undefined,
      warnings: pharma.warnings || undefined,
      interactions: pharma.interactions || undefined,
    };

    const outcome = buildRemedyMappingsFor(drug, candidates, {
      limit: MAX_CANDIDATES_PER_PHARMA,
      forbiddenRemedies: forbiddenTermsByPharma.get(pharma.id) ?? [],
    });

    // The policy refuses this drug outright. Topping it up to a minimum count
    // would be the coverage target overruling a safety rule, so it is skipped.
    if (outcome.kind === "unknown") continue;

    const needed = Math.max(MIN_MAPPINGS_PER_PHARMA - mapped.size, 0);
    if (needed === 0) continue;

    const toCreate = outcome.data
      .filter((match) => !mapped.has(match.id))
      .slice(0, needed);

    if (toCreate.length === 0) continue;

    await prisma.naturalRemedyMapping.createMany({
      data: toCreate.map((match) => ({
        pharmaceuticalId: pharma.id,
        naturalRemedyId: match.id,
        similarityScore: match.similarityScore,
        matchingNutrients: match.matchingNutrients,
        replacementType: match.replacementType,
      })),
      skipDuplicates: true,
    });

    created += toCreate.length;
  }

  const pharmaWithNoMappings = await prisma.pharmaceutical.count({
    where: { remedies: { none: {} } },
  });

  console.log(
    `  Generated ${created} additional mappings. Pharmaceuticals with 0 mappings: ${pharmaWithNoMappings}.`,
  );
}

async function ensureSubscriptionFeatureData(): Promise<void> {
  console.log("\nEnsuring subscription feature demo data...");

  const demoEmail = process.env.SEED_DEMO_EMAIL || DEFAULT_DEMO_EMAIL;
  const demoUsers: DemoUserSeed[] = [
    {
      email: demoEmail,
      name: "Alex Rivera",
      role: UserRole.user,
      plan: SubscriptionPlan.premium,
      status: "active",
      interval: "yearly",
      categories: ["Pain Relief", "Sleep", "Stress"],
      goals: ["Reduce pharma reliance", "Natural-first care"],
      allergies: ["Penicillin"],
      conditions: ["Mild insomnia", "Joint discomfort"],
      dietaryPrefs: ["Mediterranean", "Low sugar"],
      featuredRemedies: [
        "Magnesium Glycinate",
        "Turmeric (Curcumin)",
        "Ashwagandha (Withania somnifera)",
        "Chamomile",
        "Melatonin",
        "Valerian Root",
      ],
    },
    {
      email: "starter@remedi.local",
      name: "Starter Plan User",
      role: UserRole.user,
      plan: SubscriptionPlan.basic,
      status: "active",
      interval: "monthly",
      categories: ["Digestive Health", "Energy"],
      goals: ["Improve consistency", "Track outcomes"],
      allergies: ["Lactose"],
      conditions: ["Occasional reflux"],
      dietaryPrefs: ["High protein", "Gluten aware"],
    },
    {
      email: "free-tier@remedi.local",
      name: "Free Tier User",
      role: UserRole.user,
      plan: SubscriptionPlan.free,
      status: "active",
      interval: null,
      categories: ["Immunity", "Focus"],
      goals: ["Try natural alternatives", "Build daily habit"],
      allergies: [],
      conditions: ["Seasonal allergies"],
      dietaryPrefs: ["Plant-forward"],
    },
    {
      email: "analyst@remedi.local",
      name: "Analytics Heavy User",
      role: UserRole.user,
      plan: SubscriptionPlan.premium,
      status: "active",
      interval: "monthly",
      categories: ["Recovery", "Inflammation", "Stress"],
      goals: ["Performance support", "Detailed tracking"],
      allergies: ["Shellfish"],
      conditions: ["Exercise-related soreness"],
      dietaryPrefs: ["Low inflammatory foods"],
    },
    {
      email: "admin@remedi.local",
      name: "Remedi Admin",
      role: UserRole.admin,
      plan: SubscriptionPlan.premium,
      status: "active",
      interval: "yearly",
      categories: ["Clinical Safety", "Interactions"],
      goals: ["Moderate community content", "Review safety signals"],
      allergies: [],
      conditions: [],
      dietaryPrefs: ["Balanced"],
    },
  ];

  const remedyCatalog = await prisma.naturalRemedy.findMany({
    select: { id: true, name: true, category: true },
    orderBy: { name: "asc" },
    take: REQUIRED_REMEDY_SAMPLE_SIZE,
  });

  if (remedyCatalog.length < 24) {
    throw new Error(
      `Need at least 24 remedies to seed rich demo data, found ${remedyCatalog.length}.`,
    );
  }

  let seededUsers = 0;
  let seededSearches = 0;
  let seededFavorites = 0;
  let seededEvents = 0;
  let seededUsageRecords = 0;
  let seededJournalEntries = 0;
  let seededReports = 0;
  let seededReviews = 0;
  let seededContributions = 0;
  let seededConversionEvents = 0;

  for (const [userIndex, seedUser] of demoUsers.entries()) {
    const user = await prisma.user.upsert({
      where: { email: seedUser.email },
      update: {
        name: seedUser.name,
        role: seedUser.role,
        hasUsedTrial: true,
        trialStartDate: daysAgo(35 + userIndex * 3),
        trialEndDate: daysAgo(21 + userIndex * 3),
      },
      create: {
        email: seedUser.email,
        name: seedUser.name,
        role: seedUser.role,
        hasUsedTrial: true,
        trialStartDate: daysAgo(35 + userIndex * 3),
        trialEndDate: daysAgo(21 + userIndex * 3),
      },
    });
    seededUsers++;

    await prisma.subscription.upsert({
      where: { userId: user.id },
      update: {
        plan: seedUser.plan,
        status: seedUser.status,
        interval: seedUser.interval,
        currentPeriodStart: daysAgo(20 - userIndex),
        currentPeriodEnd: daysAgo(-10 + userIndex),
        cancelAtPeriodEnd: false,
      },
      create: {
        userId: user.id,
        plan: seedUser.plan,
        status: seedUser.status,
        interval: seedUser.interval,
        currentPeriodStart: daysAgo(20 - userIndex),
        currentPeriodEnd: daysAgo(-10 + userIndex),
      },
    });

    await prisma.emailPreference.upsert({
      where: { userId: user.id },
      update: {
        weeklyDigest: true,
        marketingEmails: seedUser.plan !== SubscriptionPlan.free,
        productUpdates: true,
        subscriptionReminders: true,
      },
      create: {
        userId: user.id,
        weeklyDigest: true,
        marketingEmails: seedUser.plan !== SubscriptionPlan.free,
        productUpdates: true,
        subscriptionReminders: true,
      },
    });

    await prisma.healthProfile.upsert({
      where: { userId: user.id },
      update: {
        categories: seedUser.categories,
        goals: seedUser.goals,
        allergies: seedUser.allergies,
        conditions: seedUser.conditions,
        dietaryPrefs: seedUser.dietaryPrefs,
      },
      create: {
        userId: user.id,
        categories: seedUser.categories,
        goals: seedUser.goals,
        allergies: seedUser.allergies,
        conditions: seedUser.conditions,
        dietaryPrefs: seedUser.dietaryPrefs,
      },
    });

    const startIndex = userIndex * 12;
    const catalogSlice =
      remedyCatalog.slice(startIndex, startIndex + 12).length === 12
        ? remedyCatalog.slice(startIndex, startIndex + 12)
        : remedyCatalog.slice(0, 12);
    const featured = seedUser.featuredRemedies?.length
      ? await prisma.naturalRemedy.findMany({
          where: { name: { in: seedUser.featuredRemedies } },
          select: { id: true, name: true, category: true },
        })
      : [];
    featured.sort(
      (a, b) =>
        (seedUser.featuredRemedies ?? []).indexOf(a.name) -
        (seedUser.featuredRemedies ?? []).indexOf(b.name),
    );
    const userRemedies = [
      ...featured,
      ...catalogSlice.filter((r) => !featured.some((f) => f.id === r.id)),
    ].slice(0, 12);

    await Promise.all([
      prisma.medicationCabinet.deleteMany({ where: { userId: user.id } }),
      prisma.favorite.deleteMany({ where: { userId: user.id } }),
      prisma.searchHistory.deleteMany({ where: { userId: user.id } }),
      prisma.userEvent.deleteMany({ where: { userId: user.id } }),
      prisma.usageRecord.deleteMany({ where: { userId: user.id } }),
      prisma.remedyJournal.deleteMany({ where: { userId: user.id } }),
      prisma.remedyReport.deleteMany({ where: { userId: user.id } }),
      prisma.remedyReview.deleteMany({ where: { userId: user.id } }),
      prisma.remedyContribution.deleteMany({ where: { userId: user.id } }),
      prisma.conversionEvent.deleteMany({ where: { userId: user.id } }),
    ]);

    const medications = [
      {
        name: "Magnesium Glycinate",
        type: "supplement",
        dosage: "200mg",
        frequency: "daily",
        notes: "Evening use for sleep support",
        startDate: daysAgo(90),
      },
      {
        name: "Omega-3 Fish Oil",
        type: "supplement",
        dosage: "1000mg",
        frequency: "daily",
        notes: "With first meal",
        startDate: daysAgo(60),
      },
      {
        name: "Ibuprofen",
        type: "pharmaceutical",
        dosage: "200mg",
        frequency: "as_needed",
        notes: "Used sparingly for breakthrough pain",
        startDate: daysAgo(120),
      },
      {
        name: "Turmeric Extract",
        type: "natural_remedy",
        dosage: "500mg",
        frequency: "daily",
        notes: "Taken with meals",
        startDate: daysAgo(75),
      },
    ];

    await prisma.medicationCabinet.createMany({
      data: medications.map((medication) => ({
        userId: user.id,
        ...medication,
      })),
    });

    const favorites = userRemedies.slice(0, 6).map((remedy, index) => ({
      userId: user.id,
      remedyId: remedy.id,
      remedyName: remedy.name,
      collectionName:
        index % 2 === 0
          ? "Daily Stack"
          : index % 3 === 0
            ? "Sleep Support"
            : null,
      notes: `Seeded favorite for ${remedy.category.toLowerCase()}.`,
      createdAt: daysAgo(14 - index),
      updatedAt: daysAgo(14 - index),
    }));

    await prisma.favorite.createMany({ data: favorites });
    seededFavorites += favorites.length;

    const queries = [
      "ibuprofen",
      "melatonin",
      "magnesium for sleep",
      "omega 3 alternatives",
      "natural anti inflammatory",
      "vitamin d deficiency",
      "ashwagandha stress",
      "turmeric dosage",
      "ginger interactions",
      "probiotics bloating",
      "sleep quality supplements",
      "headache remedy",
    ];

    const searchHistoryRows = queries.map((query, index) => ({
      userId: user.id,
      query,
      resultsCount: 2 + ((index + userIndex) % 7),
      createdAt: daysAgo(index + userIndex),
    }));

    await prisma.searchHistory.createMany({ data: searchHistoryRows });
    seededSearches += searchHistoryRows.length;

    for (let day = 0; day < 30; day++) {
      const usageDate = daysAgo(day);
      await prisma.usageRecord.upsert({
        where: {
          userId_date: {
            userId: user.id,
            date: usageDate,
          },
        },
        update: {
          searches: 3 + ((userIndex + day) % 8),
          aiSearches: 1 + ((userIndex + day) % 4),
          comparisons: (userIndex + day) % 4,
          exports: (userIndex + day) % 3,
        },
        create: {
          userId: user.id,
          date: usageDate,
          searches: 3 + ((userIndex + day) % 8),
          aiSearches: 1 + ((userIndex + day) % 4),
          comparisons: (userIndex + day) % 4,
          exports: (userIndex + day) % 3,
        },
      });
      seededUsageRecords++;
    }

    const journalRows = userRemedies
      .slice(0, 4)
      .flatMap(
        (remedy, remedyOffset): Prisma.RemedyJournalCreateManyInput[] => {
          // The first featured remedy gets six weeks of history that improves
          // over time, so its trend chart has something to show. It skips
          // today, which leaves room to log today's entry in a demo.
          if (remedyOffset === 0 && seedUser.featuredRemedies?.length) {
            return [1, 8, 15, 22, 29, 36].map((daysBack, i) => ({
              userId: user.id,
              remedyId: remedy.id,
              remedyName: remedy.name,
              date: daysAgo(daysBack),
              rating: [5, 4, 4, 3, 3, 2][i] ?? 3,
              symptoms: ["Sleep disruption"],
              sideEffects: [],
              dosageTaken: "200 mg before bed",
              notes: JOURNAL_NOTES[i % 2],
              mood: [4, 4, 4, 3, 3, 3][i] ?? 3,
              energyLevel: [4, 4, 3, 3, 3, 2][i] ?? 3,
              sleepQuality: [5, 4, 4, 3, 2, 2][i] ?? 3,
            }));
          }
          return [0, 7].map((weekOffset) => ({
            userId: user.id,
            remedyId: remedy.id,
            remedyName: remedy.name,
            date: daysAgo(weekOffset + remedyOffset * 3),
            rating: 3 + ((userIndex + remedyOffset) % 3),
            symptoms: ["Inflammation", "Sleep disruption"],
            sideEffects: remedyOffset % 2 === 0 ? [] : ["Mild digestive upset"],
            dosageTaken: "1 serving",
            notes:
              JOURNAL_NOTES[
                (remedyOffset * 2 + weekOffset / 7) % JOURNAL_NOTES.length
              ],
            mood: 3 + ((userIndex + remedyOffset) % 3),
            energyLevel: 3 + ((userIndex + remedyOffset + 1) % 3),
            sleepQuality: 3 + ((userIndex + remedyOffset + 2) % 3),
          }));
        },
      );

    await prisma.remedyJournal.createMany({ data: journalRows });
    seededJournalEntries += journalRows.length;

    // Same shape as lib/ai/report-generator.ts writes and ReportViewer reads.
    const reportRows = [
      {
        userId: user.id,
        title: "Monthly Wellness Overview",
        queryType: "custom",
        queryInput: "Summarize regimen effectiveness and symptom changes",
        status: "complete",
        content: {
          summary: `Over the last 30 days you logged ${journalRows.length} journal entries across ${new Set(journalRows.map((row) => row.remedyName)).size} remedies. Your sleep notes were the most consistent, and entries mention less stiffness on walking days.`,
          recommendations: userRemedies.slice(0, 2).map((remedy, index) => ({
            name: remedy.name,
            category: remedy.category,
            evidenceLevel: index === 0 ? "Moderate" : "Strong",
            reasoning:
              index === 0
                ? "Your highest-rated remedy for sleep, logged alongside fewer night wakings."
                : "Your entries mention less joint stiffness after walks.",
            dosage:
              index === 0
                ? "As labelled, in the evening"
                : "As labelled, with food",
            warnings: [
              "Talk to your doctor or pharmacist before combining it with a prescribed medication.",
            ],
          })),
          interactionWarnings: [],
          sources: ["Journal entries", "Medication cabinet", "Usage records"],
        },
      },
      {
        userId: user.id,
        title: "Interaction Risk Snapshot",
        queryType: "drug_alternative",
        queryInput: "Check current cabinet for potential conflicts",
        status: "complete",
        content: {
          summary:
            "Checked every pair in your medication cabinet. No known interactions were found in Remedi's database. That does not guarantee there are none, so re-check after any change.",
          interactionCheck: "checked",
          recommendations: [],
          interactionWarnings: [],
          sources: ["Interaction checker", "Medication cabinet"],
        },
      },
    ];

    await prisma.remedyReport.createMany({ data: reportRows });
    seededReports += reportRows.length;

    const eventRows = searchHistoryRows.map((searchRow, index) => ({
      userId: user.id,
      eventType: index % 2 === 0 ? "search" : "view_remedy",
      eventData:
        index % 2 === 0
          ? { query: searchRow.query, resultsCount: searchRow.resultsCount }
          : { remedyId: favorites[index % favorites.length]?.remedyId },
      page:
        index % 2 === 0
          ? "/"
          : `/remedy/${favorites[index % favorites.length]?.remedyId}`,
      referrer: "/",
      userAgent: "seed-script",
      createdAt: searchRow.createdAt,
    }));

    await prisma.userEvent.createMany({ data: eventRows });
    seededEvents += eventRows.length;

    const conversionRows = [
      {
        userId: user.id,
        eventType: "upgrade_prompt_shown",
        eventSource: "feature_gate",
        planTarget: "premium",
        metadata: { location: "journal", seeded: true },
        createdAt: daysAgo(20 - userIndex),
      },
      {
        userId: user.id,
        eventType: "trial_started",
        eventSource: "pricing_page",
        planTarget: "premium",
        metadata: { seeded: true },
        createdAt: daysAgo(18 - userIndex),
      },
      {
        userId: user.id,
        eventType: "upgrade_clicked",
        eventSource: "usage_limit_banner",
        planTarget: seedUser.plan,
        metadata: { seeded: true },
        createdAt: daysAgo(10 - userIndex),
      },
    ];
    await prisma.conversionEvent.createMany({ data: conversionRows });
    seededConversionEvents += conversionRows.length;

    const reviewRows = userRemedies.slice(0, 3).map((remedy, index) => ({
      userId: user.id,
      remedyId: remedy.id,
      remedyName: remedy.name,
      rating: 3 + ((index + userIndex) % 3),
      title: `${remedy.name} progress update`,
      comment:
        "Seeded review: measurable benefit over 2-4 weeks with consistent use.",
      helpful: index + userIndex,
      verified: true,
    }));
    await prisma.remedyReview.createMany({ data: reviewRows });
    seededReviews += reviewRows.length;

    const contributionRows = [
      {
        userId: user.id,
        name: `Seeded Remedy Blend ${userIndex + 1}A`,
        description: "Community-submitted blend for stress and sleep support.",
        category: "Community Blend",
        ingredients: ["Magnesium", "L-Theanine", "Lemon Balm"],
        benefits: ["Calm support", "Sleep onset"],
        usage: "Take 45 minutes before bedtime.",
        dosage: "1 capsule",
        precautions: "Avoid with sedative medications.",
        scientificInfo:
          "Includes ingredients with moderate evidence in sleep quality.",
        references: ["https://pubmed.ncbi.nlm.nih.gov/"],
        imageUrl: null,
        status: "pending" as const,
      },
      {
        userId: user.id,
        name: `Seeded Remedy Blend ${userIndex + 1}B`,
        description: "Community formula for daytime focus and reduced fatigue.",
        category: "Community Blend",
        ingredients: ["Rhodiola", "B Vitamins", "CoQ10"],
        benefits: ["Energy support", "Focus support"],
        usage: "Take with breakfast.",
        dosage: "1 capsule",
        precautions: "Stop use if jitteriness occurs.",
        scientificInfo: "Adaptogenic and mitochondrial-support ingredients.",
        references: ["https://pubmed.ncbi.nlm.nih.gov/"],
        imageUrl: null,
        status: "approved" as const,
      },
    ];

    await prisma.remedyContribution.createMany({ data: contributionRows });
    seededContributions += contributionRows.length;
  }

  console.log("Subscription feature demo data ensured.");
  console.log(
    `  Seeded demo users: ${seededUsers}, searches: ${seededSearches}, favorites: ${seededFavorites}, usage records: ${seededUsageRecords}`,
  );
  console.log(
    `  Seeded events: ${seededEvents}, conversion events: ${seededConversionEvents}, journal entries: ${seededJournalEntries}, reports: ${seededReports}`,
  );
  console.log(
    `  Seeded reviews: ${seededReviews}, contributions: ${seededContributions}`,
  );
}

main()
  .catch((e) => {
    console.error("Error seeding database:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
