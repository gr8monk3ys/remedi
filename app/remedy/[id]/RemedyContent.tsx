import Link from "next/link";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { InteractionWarnings } from "@/components/interactions/InteractionWarnings";
import { LeafletSection } from "@/components/remedy/LeafletSection";
import { ReviewsSection } from "@/components/remedy/ReviewsSection";

interface RemedyContentProps {
  id: string;
  name: string;
  usage: string;
  dosage: string;
  precautions: string;
  scientificInfo: string;
  references: { title: string; url: string }[];
  sourceUrl?: string | null;
  relatedRemedies: { id: string; name: string }[];
}

export function RemedyContent({
  id,
  name,
  usage,
  dosage,
  precautions,
  scientificInfo,
  references,
  sourceUrl,
  relatedRemedies,
}: RemedyContentProps) {
  const sources = (() => {
    const list = [...references];
    if (sourceUrl && !list.some((ref) => ref.url === sourceUrl)) {
      list.unshift({ title: "Primary source", url: sourceUrl });
    }

    const seen = new Set<string>();
    return list.filter((ref) => {
      if (!ref.url) return false;
      if (seen.has(ref.url)) return false;
      seen.add(ref.url);
      return true;
    });
  })();

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_16rem]">
      <div className="min-w-0 space-y-10">
        <div className="rounded-lg bg-card">
          <LeafletSection title="Usage">{usage}</LeafletSection>
          <LeafletSection title="Dosage">{dosage}</LeafletSection>
          <LeafletSection title="Precautions">{precautions}</LeafletSection>
          <InteractionWarnings remedyName={name} precautions={precautions} />
          <LeafletSection title="Scientific Information">
            <p>{scientificInfo}</p>
            {sources.length > 0 && (
              <div className="mt-4">
                <h4 className="text-lg font-bold">Sources</h4>
                <ul className="mt-1 space-y-1.5">
                  {sources.map((ref) => (
                    <li key={ref.url}>
                      <a
                        href={ref.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary underline underline-offset-2 hover:no-underline"
                      >
                        {ref.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </LeafletSection>
        </div>

        {/* Medical Disclaimer */}
        <Alert variant="warning" className="border-4 sm:px-7 sm:py-5">
          {/* A peer of the h3 leaflet sections above it, not a child. */}
          <AlertTitle level={3} className="text-2xl font-extrabold">
            Medical Disclaimer
          </AlertTitle>
          <AlertDescription className="max-w-[68ch] text-base">
            This information is for educational purposes only and is not medical
            advice. A natural remedy is not a replacement for a prescribed
            medication. Never stop or change a prescribed medication without
            talking to your doctor or pharmacist. Always consult a qualified
            healthcare provider before using any natural remedy.
          </AlertDescription>
        </Alert>

        {/* Reviews */}
        <ReviewsSection remedyId={id} remedyName={name} />
      </div>

      {relatedRemedies.length > 0 && (
        <aside className="lg:sticky lg:top-24">
          <h3 className="text-2xl font-extrabold leading-none">
            Related Remedies
          </h3>

          <ul className="mt-3 divide-y divide-border-strong border-y border-border-strong">
            {relatedRemedies.map((related) => (
              <li key={related.id}>
                <Link
                  href={`/remedy/${related.id}`}
                  className="block py-2.5 text-lg font-semibold underline-offset-4 hover:underline"
                >
                  {related.name}
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  );
}
