/**
 * Remedy names that have more than one curated entry (#116).
 *
 * `NaturalRemedy.name` is unique, so only one entry per name can be seeded.
 * The seed used to leave the choice to `createMany({ skipDuplicates: true })`,
 * which keeps whichever entry comes first in `index.ts`: reordering two spreads
 * there would silently swap the live record. The choice is now named here.
 *
 * Each value is the source file whose entry is seeded. Every one is pinned to
 * the entry production already has, so this changes nothing that is served.
 * The other entry stays in its file until someone merges or picks between the
 * pair (see #116); when a pair is resolved, delete its line here, and the
 * check below fails until the line is gone.
 */
export const DUPLICATE_REMEDY_SURVIVORS: Readonly<Record<string, string>> = {
  "Epsom Salt Bath": "remedies-minerals",
  "Devils Claw": "remedies-herbs",
  "White Willow Bark": "remedies-herbs",
  "Dandelion Root": "remedies-herbs",
  "Marshmallow Root": "remedies-herbs",
  Triphala: "remedies-herbs",
  "Astragalus (Huang Qi)": "remedies-herbs",
  "Burdock Root": "remedies-herbs-extended",
  "Red Clover": "remedies-herbs-extended",
  "Blue Vervain": "remedies-herbs-extended",
  "Wood Betony": "remedies-herbs-extended",
  Yarrow: "remedies-herbs-extended",
  Elecampane: "remedies-herbs-extended",
  "Activated Charcoal": "remedies-probiotics",
  "Bone Broth": "remedies-foods",
  "Diindolylmethane (DIM)": "remedies-additional",
};

export interface RemedySource<T extends { name: string }> {
  source: string;
  remedies: readonly T[];
}

export interface DroppedRemedy {
  name: string;
  source: string;
  keptFrom: string;
}

/**
 * One entry per remedy name, in source order. A name curated in more than one
 * place must be listed in `survivors`, naming the source to keep; an unlisted
 * duplicate, a duplicate inside one source, or a stale or wrong survivor entry
 * throws, so a new duplicate can never be dropped silently again.
 */
export function resolveDuplicateRemedies<T extends { name: string }>(
  sources: readonly RemedySource<T>[],
  survivors: Readonly<Record<string, string>>,
): { remedies: T[]; dropped: DroppedRemedy[] } {
  const sourcesByName = new Map<string, string[]>();
  for (const { source, remedies } of sources) {
    for (const { name } of remedies) {
      const seenIn = sourcesByName.get(name) ?? [];
      seenIn.push(source);
      sourcesByName.set(name, seenIn);
    }
  }

  const problems: string[] = [];
  for (const [name, seenIn] of sourcesByName) {
    if (seenIn.length < 2) continue;
    const keep = survivors[name];
    if (new Set(seenIn).size !== seenIn.length) {
      problems.push(`"${name}" appears more than once in ${seenIn.join(", ")}`);
    } else if (keep === undefined) {
      problems.push(
        `"${name}" is curated in ${seenIn.join(" and ")}; merge the entries ` +
          `or name the one to seed in DUPLICATE_REMEDY_SURVIVORS`,
      );
    } else if (!seenIn.includes(keep)) {
      problems.push(
        `"${name}" survivor ${keep} is not one of ${seenIn.join(", ")}`,
      );
    }
  }
  for (const name of Object.keys(survivors)) {
    if ((sourcesByName.get(name)?.length ?? 0) < 2) {
      problems.push(
        `"${name}" is no longer duplicated; remove it from DUPLICATE_REMEDY_SURVIVORS`,
      );
    }
  }
  if (problems.length > 0) {
    throw new Error(
      `Duplicate remedy names in seed data:\n  ${problems.join("\n  ")}`,
    );
  }

  const remedies: T[] = [];
  const dropped: DroppedRemedy[] = [];
  for (const { source, remedies: entries } of sources) {
    for (const remedy of entries) {
      const keep = survivors[remedy.name];
      if (keep === undefined || keep === source) {
        remedies.push(remedy);
      } else {
        dropped.push({ name: remedy.name, source, keptFrom: keep });
      }
    }
  }
  return { remedies, dropped };
}
