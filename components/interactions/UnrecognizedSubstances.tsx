import { ShieldQuestion } from "lucide-react";

const listOf = new Intl.ListFormat("en", { type: "conjunction" });

/** Names joined for a sentence: "A, B, and C". */
export function joinNames(names: string[]): string {
  return listOf.format(names);
}

/**
 * Names the substances an interaction check left out.
 *
 * A name we cannot identify was never looked up, so the reader has to be told
 * that it is still an open question and not part of any "none found".
 */
export function UnrecognizedSubstances({
  names,
}: {
  names: string[];
}): React.ReactElement | null {
  if (names.length === 0) return null;

  const they = names.length === 1 ? "it was" : "they were";

  return (
    <div
      role="alert"
      className="flex gap-3 rounded-lg border-2 border-dashed border-foreground bg-card p-4 sm:p-5"
    >
      <ShieldQuestion className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <h3 className="break-words text-xl font-bold leading-tight">
          Not checked: {joinNames(names)}
        </h3>
        <p className="mt-1 max-w-[62ch]">
          We could not identify {joinNames(names)}, so {they} not checked for
          interactions. This is not a confirmation that none exist. Check the
          spelling, try the generic name printed on the label, or ask your
          pharmacist.
        </p>
      </div>
    </div>
  );
}
