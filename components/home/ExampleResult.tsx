import Link from "next/link";
import { EvidenceBars } from "@/components/remedy/EvidenceBadge";
import { ReplacementTypeBadge } from "@/components/remedy/ReplacementTypeBadge";
import { RxGlyph } from "@/components/ui/wordmark";
import { getEvidenceMeta } from "@/lib/evidence-levels";
import { HOME_EXAMPLE } from "@/lib/home-example";
import { replacementTypeMeta } from "@/lib/replacement-type";
import { cn } from "@/lib/utils";

/**
 * A static, clearly marked example of what a search returns, printed as the
 * label on a prescription bottle: the drug, then one sticker for each Remedy
 * Mapping. It has the same parts as a live result (the Replacement Type, the
 * Evidence Level, the relevance figure) and nothing to click except the
 * interaction checker. The data is copied from the seed; see
 * lib/home-example.ts.
 */
export function ExampleResult({ className }: { className?: string }) {
  return (
    <figure aria-labelledby="example-result-caption" className={className}>
      <div aria-hidden="true">
        <div className="bottle-cap" />
        <div className="bottle-neck" />
      </div>
      <div className="bottle-body">
        <div className="bg-label-stock text-label-ink">
          <figcaption
            id="example-result-caption"
            className="flex flex-wrap justify-between gap-x-4 border-b-2 border-label-ink px-4 py-2 text-xs"
          >
            <span className="font-bold">
              Example: searching {HOME_EXAMPLE.drug}
            </span>
            <span>Not a live search</span>
          </figcaption>

          <div className="flex items-start justify-between gap-4 px-4 pt-3 pb-3">
            <div>
              <p className="condensed text-5xl font-extrabold leading-none">
                {HOME_EXAMPLE.drug}
              </p>
              <p className="mt-1 text-sm">{HOME_EXAMPLE.category}</p>
            </div>
            <RxGlyph className="mt-1 h-9 w-9 shrink-0" />
          </div>

          <ul className="space-y-1">
            {HOME_EXAMPLE.mappings.map((mapping) => {
              const label = replacementTypeMeta(mapping.replacementType);
              const evidence = getEvidenceMeta(mapping.evidenceLevel);
              return (
                <li
                  key={mapping.remedy}
                  className={cn("px-4 py-2.5", label?.badgeClassName)}
                >
                  <ReplacementTypeBadge
                    type={mapping.replacementType}
                    className="p-0 text-sm"
                  />
                  <p className="condensed text-2xl font-extrabold leading-tight">
                    {mapping.remedy}
                  </p>
                  {label && (
                    <p className="text-sm leading-snug">{label.limit}</p>
                  )}
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-4 text-sm">
                    {evidence && (
                      <span className="inline-flex items-center gap-1.5">
                        <EvidenceBars bars={evidence.bars} />
                        {evidence.label}
                      </span>
                    )}
                    <span className="tabular">
                      {Math.round(mapping.similarityScore * 100)}% relevance
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs">Source: {mapping.source}</p>
                </li>
              );
            })}
          </ul>

          <p className="px-4 py-3 text-xs">
            Relevance reflects shared ingredients and properties. It is not a
            measure of medical effectiveness.{" "}
            <Link
              href="/interactions"
              className="font-bold underline underline-offset-2"
            >
              Check interactions
            </Link>
            , then ask your pharmacist or doctor, before you take anything with
            a medication.
          </p>
        </div>
      </div>
    </figure>
  );
}
