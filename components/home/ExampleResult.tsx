import Link from "next/link";
import { ReplacementTypeBadge } from "@/components/remedy/ReplacementTypeBadge";
import { getEvidenceMeta } from "@/lib/evidence-levels";
import { HOME_EXAMPLE } from "@/lib/home-example";
import { replacementTypeMeta } from "@/lib/replacement-type";
import { cn } from "@/lib/utils";

/**
 * A static, clearly marked example of what a search returns, so the shape of
 * an answer is visible before anyone types. Built from the same parts as a
 * live result card (the sticker band, the Replacement Type chip, the
 * relevance figure) but with nothing to click except the interaction checker.
 * The data is copied from the seed; see lib/home-example.ts.
 */
export function ExampleResult({ className }: { className?: string }) {
  return (
    <figure
      aria-labelledby="example-result-caption"
      className={cn(
        "rounded-lg border border-border-strong bg-card",
        className,
      )}
    >
      <figcaption
        id="example-result-caption"
        className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-3"
      >
        <span className="text-sm font-semibold">
          Example: searching {HOME_EXAMPLE.drug}
        </span>
        <span className="text-xs text-muted-foreground">
          Not a live search. Three of its mappings, from the catalogue.
        </span>
      </figcaption>

      <div className="px-4 pt-4">
        <p className="text-xl font-bold tracking-[-0.02em]">
          {HOME_EXAMPLE.drug}
        </p>
        <p className="text-sm text-muted-foreground">{HOME_EXAMPLE.category}</p>
      </div>

      <ul className="space-y-2 p-4">
        {HOME_EXAMPLE.mappings.map((mapping) => {
          const label = replacementTypeMeta(mapping.replacementType);
          const evidence = getEvidenceMeta(mapping.evidenceLevel);
          return (
            <li
              key={mapping.remedy}
              className="relative overflow-hidden rounded-lg border border-border bg-card p-4 pt-5"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "absolute inset-x-0 top-0 h-1",
                  label?.bandClassName,
                )}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[15px] font-semibold">{mapping.remedy}</p>
                <ReplacementTypeBadge type={mapping.replacementType} />
              </div>
              <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                {mapping.description}
              </p>
              <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {evidence && <span>{evidence.label}</span>}
                <span className="tabular font-mono">
                  {Math.round(mapping.similarityScore * 100)}% relevance
                </span>
              </p>
            </li>
          );
        })}
      </ul>

      <div className="space-y-1.5 border-t border-border px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        <p>
          Relevance reflects shared ingredients and properties. It is not a
          measure of medical effectiveness.
        </p>
        <p>
          <Link
            href="/interactions"
            className="font-medium text-foreground underline decoration-border-strong underline-offset-4 hover:decoration-foreground"
          >
            Check interactions before taking anything alongside a medication
          </Link>
        </p>
      </div>
    </figure>
  );
}
