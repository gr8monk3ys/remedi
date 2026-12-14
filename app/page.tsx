import type { Metadata } from "next";
import { ExampleResult } from "@/components/home/ExampleResult";
import { OnboardingWrapper } from "@/components/home/OnboardingWrapper";
import { FavoritesSection } from "@/components/home/FavoritesSection";
import { SearchSection } from "@/components/home/SearchSection";
import { REPLACEMENT_TYPE_META } from "@/lib/replacement-type";
import { pageMetadata } from "@/lib/seo";
import { generateWebApplicationSchema } from "@/lib/structured-data";
import { cn } from "@/lib/utils";

export const metadata: Metadata = pageMetadata({ path: "/" });

const LABELS = [
  {
    type: "Alternative",
    body: "Studied or traditionally used for a similar purpose. Not a replacement for the drug. The strongest label, and the rarest — most medications never carry it.",
  },
  {
    type: "Complementary",
    body: "Sometimes used alongside the drug, never instead of it. Check interactions first.",
  },
  {
    type: "Supportive",
    body: "Neither. Offers general support only, and says so.",
  },
] as const;

const STEPS = [
  {
    title: "Curated database",
    body: "Every search starts against a reviewed set of drug-to-remedy mappings with safety rules applied.",
  },
  {
    title: "OpenFDA lookup",
    body: "Drugs we have not mapped yet are resolved through the FDA's public label data.",
  },
  {
    title: "Ingredient scoring",
    body: "Active ingredients and properties are scored against remedies. Anything below the display floor is not shown.",
  },
] as const;

/**
 * Below the hero the page reads like a package insert: each section's
 * heading sits in a left column beside its content, ruled off from the next.
 */
const SECTION =
  "reveal-on-scroll grid gap-4 border-t border-border-strong py-10 md:grid-cols-[13rem_1fr] md:gap-12 md:py-14";
const SIDE_HEADING = "text-base font-bold leading-snug tracking-[-0.01em]";

export default function Home() {
  return (
    <main className="px-4 pt-14 md:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(generateWebApplicationSchema()),
        }}
      />
      <div className="mx-auto max-w-6xl">
        {/* Hero: the search, then an example of what it returns. */}
        <section className="pt-10 pb-12 md:pt-16 md:pb-16">
          <p className="mb-4 text-sm font-semibold">
            Remedi is a natural remedy reference for people who take medication
          </p>
          <h1 className="max-w-3xl text-[2.25rem] font-bold leading-[1.04] tracking-[-0.035em] sm:text-5xl md:text-[3.5rem]">
            Search a drug. See what honestly relates to it.
          </h1>
          <p className="mt-5 max-w-[62ch] text-base leading-relaxed text-muted-foreground md:text-lg">
            Every mapping is labelled Similar use, Complementary or Supportive,
            so you can see what it is actually claiming. None of them is a
            replacement for a prescribed medication. Some medications carry no
            mappings at all — that is a decision, not a gap.
          </p>

          <div className="mt-8 max-w-3xl">
            {/* globals.css hides the example once real results show here. */}
            <div className="home-search">
              <SearchSection />
            </div>
            <ExampleResult className="home-example mt-4" />
          </div>
        </section>

        <div className="max-w-3xl pb-12 empty:hidden">
          <FavoritesSection />
        </div>

        <section aria-labelledby="labels-heading" className={SECTION}>
          <h2 id="labels-heading" className={SIDE_HEADING}>
            What a label is allowed to claim
          </h2>
          <dl className="divide-y divide-border border-y border-border">
            {LABELS.map(({ type, body }) => {
              const meta = REPLACEMENT_TYPE_META[type];
              return (
                <div
                  key={type}
                  className="grid gap-2 py-4 sm:grid-cols-[9.5rem_1fr] sm:gap-6"
                >
                  <dt>
                    <span
                      className={cn(
                        "inline-flex items-center rounded-sm border px-2 py-0.5 text-sm font-semibold",
                        meta.badgeClassName,
                      )}
                    >
                      {meta.label}
                    </span>
                  </dt>
                  <dd className="text-sm leading-relaxed text-muted-foreground">
                    {body}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>

        <section aria-labelledby="demo-heading" className={SECTION}>
          <h2 id="demo-heading" className={SIDE_HEADING}>
            Every feature, in under two minutes
          </h2>
          <video
            controls
            playsInline
            preload="none"
            poster="/videos/remedi-demo-poster.jpg"
            aria-label="Remedi demo, narrated with captions"
            className="aspect-[16/10] w-full max-w-3xl rounded-lg border border-border-strong bg-card"
          >
            <source src="/videos/remedi-demo.mp4" type="video/mp4" />
            <track
              kind="captions"
              src="/videos/remedi-demo.vtt"
              srcLang="en"
              label="English"
              default
            />
          </video>
        </section>

        <section aria-labelledby="how-heading" className={SECTION}>
          <div>
            <h2 id="how-heading" className={SIDE_HEADING}>
              How it works
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Three passes, from curated data to a scored mapping. The pipeline
              prefers reviewed mappings and falls back to public data, never the
              other way round.
            </p>
          </div>
          <div>
            <ol className="divide-y divide-border border-y border-border">
              {STEPS.map(({ title, body }, index) => (
                <li
                  key={title}
                  className="grid grid-cols-[2rem_1fr] gap-x-3 py-4"
                >
                  <span className="tabular text-sm font-bold">
                    {index + 1}.
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      {body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-5">
              <OnboardingWrapper />
            </div>
          </div>
        </section>

        {/* The disclaimer is set like a package insert's boxed warning. */}
        <section aria-labelledby="disclaimer-heading" className="pb-16">
          <div className="max-w-3xl border-2 border-foreground p-5 md:p-6">
            <h2 id="disclaimer-heading" className="text-base font-bold">
              Not medical advice
            </h2>
            <p className="mt-2 text-sm leading-relaxed">
              This application is for informational purposes only and is not a
              substitute for professional medical advice. Always consult a
              healthcare provider before making changes to your treatment plan.
              Never stop or change a prescribed medication without talking to
              your doctor or pharmacist.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
