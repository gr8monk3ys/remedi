/**
 * Which recorded Drug Interactions a typed name reaches.
 *
 * The rows are written for people: "SSRIs (Selective Serotonin Reuptake
 * Inhibitors)", "Garlic Supplements", "Statins (Simvastatin, ...)". Looking a
 * typed name up as a substring of those strings answered "none found" for
 * sertraline and St. John's Wort. So a name is first resolved to a Substance
 * Identity from the catalogue (its other names, its ingredients, its class),
 * and the identity is matched against the row.
 *
 * Pure: callers supply the catalogue and the rows. Every class membership used
 * here is one the curated catalogue already records; nothing is inferred.
 */

import {
  INTERACTION_STOPWORDS,
  type InteractionRow,
} from "@/lib/remedy-matcher";

/** A catalogue entry, reduced to what identifies the substance. */
export interface SubstanceRecord {
  kind: "drug" | "remedy";
  name: string;
  genericName?: string | null;
  category?: string;
  ingredients?: string[];
  /** Curated drugs name their brands here: "Brand names include Tylenol." */
  description?: string | null;
}

type Words = readonly string[];

export interface SubstanceIdentity {
  /** The words as typed, dose removed. */
  typed: Words;
  /** Whether the catalogue holds this substance. */
  catalogued: boolean;
  /** Names it goes by as a remedy, plus any words the catalogue cannot place. */
  remedyNames: Words[];
  /** Names it goes by as a drug, plus any words the catalogue cannot place. */
  drugNames: Words[];
  /** What it contains. Matched against the drug side only: a calcium salt is not a calcium supplement. */
  contents: Words[];
  /** The classes the catalogue files it under. */
  classes: Words[];
}

const DOSE = /\b\d[\d.]*\s*(?:mg|mcg|[µμ]g|ug|g|ml|iu|units?|%)(?![a-z0-9])/g;

const DOSAGE_FORMS = new Set(
  "tablet tab capsule cap caplet softgel pill gummy er xr sr xl".split(" "),
);

/** Lowercase words, so that spelling differences do not hide a match. */
function wordsOf(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['’‘`´]/g, "")
    .replace(/(\d),(?=\d{3})/g, "$1")
    .replace(DOSE, " ")
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) =>
      word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word,
    )
    .map((word) => (word === "saint" ? "st" : word))
    .filter((word) => !DOSAGE_FORMS.has(word));
}

const STOPWORDS = new Set([...INTERACTION_STOPWORDS].flatMap(wordsOf));

const identifying = (words: Words): Words =>
  words.filter((word) => !STOPWORDS.has(word));

/** A name with any "(alias, alias)" list separated from it. */
function splitName(name: string): { heads: Words[]; aliases: Words[] } {
  const [head = "", ...rest] = name.split("(");
  const parts = (text: string): Words[] =>
    text
      .split(/[/,()]|\band\b/i)
      .map((part) => identifying(wordsOf(part)))
      .filter((words) => words.length > 0);
  return { heads: parts(head), aliases: rest.flatMap(parts) };
}

/**
 * The brands a curated description names.
 *
 * Capitalised names of one or two words only, because an FDA-sourced
 * description is label prose that can use the same words in a sentence.
 */
function brandsOf(description: string): Words[] {
  const list =
    /(?:[Bb]rands?(?: names?)?(?: include)?|Found in|abbreviated) ([^.]+)/.exec(
      description,
    )?.[1] ?? "";
  return list
    .split(/,|\band\b/)
    .map((brand) => brand.trim())
    .filter((brand) => /^[A-Z][\w-]*( [A-Z][\w-]*)?$/.test(brand))
    .map(wordsOf);
}

const sameWords = (a: Words, b: Words): boolean =>
  a.length === b.length && a.every((word, i) => word === b[i]);

function indexOfPhrase(words: Words, phrase: Words): number {
  return words.findIndex((_, start) =>
    phrase.every((word, i) => words[start + i] === word),
  );
}

/**
 * The records named in `text`, and the words no record accounts for.
 *
 * The longest phrase is taken first and its words used up, so "atorvastatin
 * calcium" is one drug and does not go on to match a calcium supplement.
 */
function findRecords(
  text: Words,
  catalogue: readonly SubstanceRecord[],
): { records: SubstanceRecord[]; rest: Words } {
  const phrases = catalogue.flatMap((record) => {
    const { heads, aliases } = splitName(record.name);
    const contents = [record.genericName ?? "", ...(record.ingredients ?? [])]
      .map(wordsOf)
      .filter((words) => words.length > 0);
    return [
      ...[...heads, ...contents, ...brandsOf(record.description ?? "")].map(
        (words) => ({ words, record }),
      ),
      // "(Raw)" or "(EPA/DHA)" names the record only when it is all of the text.
      ...aliases
        .filter((words) => sameWords(words, text))
        .map((words) => ({ words, record })),
    ];
  });
  phrases.sort((a, b) => b.words.length - a.words.length);

  const records = new Set<SubstanceRecord>();
  const taken: Words[] = [];
  let rest: Words = text;
  for (const { words, record } of phrases) {
    if (taken.some((phrase) => sameWords(phrase, words))) {
      records.add(record);
      continue;
    }
    const start = indexOfPhrase(rest, words);
    if (start === -1) continue;
    records.add(record);
    taken.push(words);
    rest = [...rest.slice(0, start), ...rest.slice(start + words.length)];
  }
  return { records: [...records], rest };
}

/** The drug table also holds supplements, which are the remedy in a row. */
const isDrug = (record: SubstanceRecord): boolean =>
  record.kind === "drug" && !/supplement/i.test(record.category ?? "");

/**
 * The names the rows themselves use, as catalogue entries.
 *
 * Without them "calcium channel blockers" is only known as calcium.
 */
export function recordedSubstances(
  rows: readonly InteractionRow[],
): SubstanceRecord[] {
  const side = (text: string, type?: string | null): SubstanceRecord[] =>
    alternativesOf(text).map(({ words }) => ({
      kind: type === "natural_remedy" ? "remedy" : "drug",
      name: words.join(" "),
    }));
  return rows.flatMap((row) => [
    ...side(row.substanceA, row.substanceAType),
    ...side(row.substanceB, row.substanceBType),
  ]);
}

/** Class words, without the ones a "Non-" rules out. */
const classWords = (record: SubstanceRecord): Words =>
  wordsOf((record.category ?? "").replace(/\bnon[- ]\w+/gi, " "));

const namesOf = (records: SubstanceRecord[]): Words[] =>
  records.map((record) => wordsOf(record.name));

/** Resolve a typed name to everything the catalogue knows it as. */
export function resolveSubstance(
  name: string,
  catalogue: readonly SubstanceRecord[],
): SubstanceIdentity {
  const typed = identifying(wordsOf(name));
  const { records, rest } = findRecords(typed, catalogue);

  const identity: SubstanceIdentity = {
    typed,
    catalogued: records.length > 0,
    remedyNames: [rest, ...namesOf(records.filter((r) => !isDrug(r)))],
    drugNames: [rest, ...namesOf(records.filter(isDrug))],
    contents: [],
    classes: [],
  };

  for (const record of records.filter(isDrug)) {
    identity.classes.push(classWords(record));
    for (const content of [record.genericName, ...(record.ingredients ?? [])]) {
      if (!content) continue;
      const words = wordsOf(content);
      identity.contents.push(words);
      // A brand's own record says only what it contains. What that is, and its
      // class, are on the generic's record.
      const generic = findRecords(words, catalogue);
      const drugs = generic.records.filter(isDrug);
      identity.contents.push(...namesOf(drugs));
      identity.classes.push(...drugs.map(classWords));
      // A supplement only when it is the whole ingredient: iron from "ferrous
      // sulfate", but not calcium from the salt of some other drug.
      if (generic.rest.length === 0) {
        identity.remedyNames.push(
          ...namesOf(generic.records.filter((r) => !isDrug(r))),
        );
      }
    }
  }
  return identity;
}

/** One alternative on a side of a row, e.g. "Statins" or "Simvastatin". */
interface Alternative {
  words: Words;
  /** Whether it can stand for a class rather than one named substance. */
  isClass: boolean;
}

/**
 * The alternatives a side lists.
 *
 * The leading name may be a class. In brackets, a plural is a class the row
 * covers ("Statins") and a singular describes the leading name: "Nadolol
 * (Beta-Blocker)" is a row about nadolol, not about every beta blocker.
 */
function alternativesOf(side: string): Alternative[] {
  const [head = "", ...rest] = side.split("(");
  const parts = (text: string, leading: boolean): Alternative[] =>
    text.split(/[/,()]|\band\b/i).map((part) => ({
      words: identifying(wordsOf(part)),
      isClass: leading || /s\s*$/i.test(part),
    }));
  return [
    ...parts(head, true),
    ...rest.flatMap((part) => parts(part, false)),
  ].filter(({ words }) => words.length > 0);
}

/**
 * Whether one word of a row is present.
 *
 * Whole words only, so "iron" is not found in "spironolactone". A lone letter
 * covers its numbered forms ("Vitamin D" and "Vitamin D3"), and a long class
 * stem may end a drug's name ("thiazide" in "hydrochlorothiazide").
 */
function hasWord(words: Words, wanted: string): boolean {
  return words.some(
    (word) =>
      word === wanted ||
      (wanted.length === 1 && /^\D\d+$/.test(word) && word[0] === wanted) ||
      (wanted.length >= 8 && word.endsWith(wanted)),
  );
}

const hasAll = (words: Words, wanted: Words): boolean =>
  wanted.every((word) => hasWord(words, word));

function matchesSide(
  identity: SubstanceIdentity,
  side: string,
  isRemedySide: boolean,
): boolean {
  const texts = isRemedySide
    ? identity.remedyNames
    : [...identity.drugNames, ...identity.contents];

  return alternativesOf(side).some(({ words, isClass }) => {
    if (texts.some((text) => hasAll(text, words))) return true;
    // Part of a recorded name ("omega-3", "birth control"), unless the
    // catalogue already says it is something else: calcium is not a calcium
    // channel blocker.
    if (
      !identity.catalogued &&
      identity.typed.some((word) => word.length > 1) &&
      indexOfPhrase(words, identity.typed) !== -1
    ) {
      return true;
    }
    return (
      !isRemedySide &&
      isClass &&
      identity.classes.length > 0 &&
      hasAll([...texts.flat(), ...identity.classes.flat()], words)
    );
  });
}

const matchesA = (identity: SubstanceIdentity, row: InteractionRow): boolean =>
  matchesSide(
    identity,
    row.substanceA,
    row.substanceAType === "natural_remedy",
  );

const matchesB = (identity: SubstanceIdentity, row: InteractionRow): boolean =>
  matchesSide(
    identity,
    row.substanceB,
    row.substanceBType === "natural_remedy",
  );

/** The rows recorded between any two of the substances. */
export function interactionsBetween<Row extends InteractionRow>(
  identities: readonly SubstanceIdentity[],
  rows: readonly Row[],
): Row[] {
  return rows.filter((row) =>
    identities.some(
      (a, i) =>
        matchesA(a, row) &&
        identities.some((b, j) => i !== j && matchesB(b, row)),
    ),
  );
}

/** The rows recorded for one substance. */
export function interactionsWith<Row extends InteractionRow>(
  identity: SubstanceIdentity,
  rows: readonly Row[],
): Row[] {
  return rows.filter(
    (row) => matchesA(identity, row) || matchesB(identity, row),
  );
}

/**
 * Whether we know what this is.
 *
 * "None found" is only an answer about a substance we could identify. For
 * anything else the check did not happen, and has to be reported that way.
 */
export function isRecognized(
  identity: SubstanceIdentity,
  rows: readonly InteractionRow[],
): boolean {
  return (
    identity.typed.length > 0 &&
    (identity.catalogued || interactionsWith(identity, rows).length > 0)
  );
}
