/**
 * Remedy names must be unique across the curated seed files (#116).
 *
 * `NaturalRemedy.name` is unique, so only one entry per name can be seeded,
 * and `createMany({ skipDuplicates: true })` would silently keep whichever
 * entry comes first in `index.ts`. Sixteen names used to be curated twice;
 * each pair has been merged into the entry production already serves. To keep
 * it that way, a name curated in more than one place now stops the seed and
 * its tests: merge the entries rather than seeding one and dropping the other.
 */

export interface RemedySource<T extends { name: string }> {
  source: string;
  remedies: readonly T[];
}

/**
 * Every remedy from every source, in source order. Throws if any name appears
 * more than once, within one source or across several, naming where.
 */
export function assertUniqueRemedyNames<T extends { name: string }>(
  sources: readonly RemedySource<T>[],
): T[] {
  const sourcesByName = new Map<string, string[]>();
  for (const { source, remedies } of sources) {
    for (const { name } of remedies) {
      const seenIn = sourcesByName.get(name) ?? [];
      seenIn.push(source);
      sourcesByName.set(name, seenIn);
    }
  }

  const problems = [...sourcesByName]
    .filter(([, seenIn]) => seenIn.length > 1)
    .map(([name, seenIn]) => `"${name}" is curated in ${seenIn.join(", ")}`);
  if (problems.length > 0) {
    throw new Error(
      `Duplicate remedy names in seed data; merge each into one entry:\n  ` +
        problems.join("\n  "),
    );
  }

  return sources.flatMap(({ remedies }) => remedies);
}
