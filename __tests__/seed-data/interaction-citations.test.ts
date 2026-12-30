import { describe, expect, it } from "vitest";
import { drugInteractions } from "@/prisma/seeds/interactions";

/**
 * Every journal citation on the curated interaction list carries the PubMed
 * id it was checked against (and the DOI where PubMed has one), so a wrong
 * paper can be caught by looking it up instead of by a reader noticing.
 *
 * A paper citation is one with a "year;volume" reference. Agency pages
 * (NIH fact sheets, FDA advisories) have no PMID and are not checked here.
 */

// Journals PubMed does not index, so no PMID can exist. Each was looked for.
const NOT_IN_PUBMED = new Set([
  "Holman CP, Bell AF. A trial of evening primrose oil in the treatment of chronic schizophrenia. J Orthomolec Psychiatry. 1983;12:302-304.",
]);

const PAPER = /\b(19|20)\d{2};/;
const PMID = /\bPMID: (\d{1,8})\./g;
const DOI = /\bdoi:(\S+)$/;
const DOI_SHAPE = /^10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+[A-Za-z0-9)]$/;

const citations = drugInteractions.flatMap((interaction) =>
  interaction.sources.map((source) => ({
    pair: `${interaction.substanceA} + ${interaction.substanceB}`,
    source,
  })),
);
const papers = citations.filter(
  ({ source }) => PAPER.test(source) && !NOT_IN_PUBMED.has(source),
);

const pmidOf = (source: string): string | undefined =>
  [...source.matchAll(PMID)][0]?.[1];
const doiOf = (source: string): string | undefined => DOI.exec(source)?.[1];

describe("curated interaction citations", () => {
  it("finds the journal citations it is meant to check", () => {
    expect(papers.length).toBeGreaterThan(70);
  });

  it("gives every journal citation exactly one PMID", () => {
    const bad = papers.filter(
      ({ source }) => [...source.matchAll(PMID)].length !== 1,
    );
    expect(bad).toEqual([]);
  });

  it("writes any DOI as a well-formed DOI at the end of the citation", () => {
    const bad = citations.filter(({ source }) => {
      if (!/\bdoi:/i.test(source)) return false;
      const doi = doiOf(source);
      return !doi || !DOI_SHAPE.test(doi);
    });
    expect(bad).toEqual([]);
  });

  it("never pairs one PMID with two DOIs or two citation texts", () => {
    const byPmid = new Map<string, Set<string>>();
    for (const { source } of papers) {
      const pmid = pmidOf(source);
      if (!pmid) continue;
      byPmid.set(pmid, (byPmid.get(pmid) ?? new Set()).add(source));
    }
    const clashes = [...byPmid].filter(([, texts]) => texts.size > 1);
    expect(clashes).toEqual([]);
  });

  it("never pairs one DOI with two PMIDs", () => {
    const byDoi = new Map<string, Set<string>>();
    for (const { source } of papers) {
      const doi = doiOf(source);
      const pmid = pmidOf(source);
      if (!doi || !pmid) continue;
      byDoi.set(
        doi.toLowerCase(),
        (byDoi.get(doi.toLowerCase()) ?? new Set()).add(pmid),
      );
    }
    const clashes = [...byDoi].filter(([, pmids]) => pmids.size > 1);
    expect(clashes).toEqual([]);
  });

  it("cites the ginkgo + warfarin review, not the citrus aurantium paper", () => {
    const ginkgoWarfarin = drugInteractions.find(
      (i) => i.substanceA === "Ginkgo Biloba" && i.substanceB === "Warfarin",
    );
    expect(ginkgoWarfarin?.sources).toContain(
      "Vaes LP, Chyka PA. Interactions of warfarin with garlic, ginger, ginkgo, or ginseng: nature of the evidence. Ann Pharmacother. 2000;34(12):1478-82. PMID: 11144706. doi:10.1345/aph.10031",
    );
    const wrong = citations.filter(({ source }) =>
      /citrus aurantium|PMID: 15541270\./i.test(source),
    );
    expect(wrong).toEqual([]);
  });
});
