/**
 * Remedy copy states what was studied, never how a remedy compares with a
 * drug. "Blood pressure reduction comparable to some medications" on Hibiscus
 * reads as permission to swap or stack it with a prescription.
 *
 * References are exempt: a citation's title is the paper's own words.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { allNaturalRemedies } from "@/prisma/seed-data";

const DRUG_COMPARISON =
  /comparable (to|with)|as effective as|as well as (some )?(medication|drug)s?|outperform|equivalent to (some )?(medication|drug)/i;

describe("remedy copy", () => {
  it("makes no drug-comparison efficacy claim", () => {
    const offenders = allNaturalRemedies.flatMap((remedy) =>
      (
        [
          ["description", remedy.description],
          ["scientificInfo", remedy.scientificInfo],
          ["usage", remedy.usage],
          ["benefits", remedy.benefits],
          ["precautions", remedy.precautions],
        ] as const
      )
        .filter(([, text]) => DRUG_COMPARISON.test(String(text ?? "")))
        .map(([field]) => `${remedy.name}.${field}`),
    );
    expect(offenders).toEqual([]);
  });

  it("the migration writes the same text the seed carries", () => {
    // The seed never updates an existing row, so production gets this copy
    // only through the migration. The two must agree.
    const sql = readFileSync(
      join(
        process.cwd(),
        "prisma/migrations/20261226000000_remove_drug_comparison_claims/migration.sql",
      ),
      "utf8",
    );
    const updates = [
      ...sql.matchAll(
        /SET "scientificInfo" = '((?:[^']|'')*)'\nWHERE "name" = '((?:[^']|'')*)'/g,
      ),
    ];
    expect(updates.length).toBeGreaterThan(0);
    for (const [, text, name] of updates) {
      const remedy = allNaturalRemedies.find(
        (r) => r.name === name!.replaceAll("''", "'"),
      );
      expect(remedy?.scientificInfo, name).toBe(text!.replaceAll("''", "'"));
    }
  });

  it("the revert script undoes exactly what the migration did", () => {
    // Prisma has no down migrations; scripts/revert-remedy-copy-20261226.sql
    // is the way back. Each of its updates must swap one migration update's
    // text back, guarded on the new text, and it must cover every update.
    const read = (path: string) =>
      readFileSync(join(process.cwd(), path), "utf8");
    const updates = (sql: string) =>
      [
        ...sql.matchAll(
          /UPDATE "NaturalRemedy"\nSET "scientificInfo" = '((?:[^']|'')*)'\nWHERE "name" = '((?:[^']|'')*)'\n {2}AND "scientificInfo" = '((?:[^']|'')*)';/g,
        ),
      ].map(([, set, name, guard]) => ({ name, set, guard }));

    const forward = updates(
      read(
        "prisma/migrations/20261226000000_remove_drug_comparison_claims/migration.sql",
      ),
    );
    const revert = updates(read("scripts/revert-remedy-copy-20261226.sql"));

    expect(forward).toHaveLength(10);
    expect(revert).toEqual(
      forward.map(({ name, set, guard }) => ({ name, set: guard, guard: set })),
    );
  });
});
