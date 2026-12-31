import type { Metadata } from "next";
import Link from "next/link";
import { ExampleResult } from "@/components/home/ExampleResult";
import { Button } from "@/components/ui/button";
import { OnboardingWrapper } from "@/components/home/OnboardingWrapper";
import { FavoritesSection } from "@/components/home/FavoritesSection";
import { SearchSection } from "@/components/home/SearchSection";
import { REPLACEMENT_TYPE_META } from "@/lib/replacement-type";
import { pageMetadata } from "@/lib/seo";
import { PLAN_LIMITS, PLANS, TRIAL_DAYS } from "@/lib/stripe-config";
import { generateWebApplicationSchema } from "@/lib/structured-data";
import { cn, formatPrice } from "@/lib/utils";

export const metadata: Metadata = pageMetadata({ path: "/" });

const LABELS = [
  {
    type: "Alternative",
    body: "Studied or traditionally used for a related symptom. It is not a treatment for the condition the drug treats, and it does not replace the drug. Evidence varies: see the rating and sources. The rarest label: most medications never carry it.",
  },
  {
    type: "Complementary",
    body: "Some people take it with the drug, never instead of it. Ask your doctor or pharmacist before you combine them, and check interactions first.",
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

export default function Home() {
  return (
    <main className="px-4 pt-14 md:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(generateWebApplicationSchema()),
        }}
      />

      {/* Hero: the search, beside a bottle labelled with an example answer.
          globals.css puts the bottle away once a real search is running. */}
      <section className="home-hero mx-auto grid max-w-6xl items-start gap-x-16 gap-y-12 pt-10 pb-16 md:pt-16 md:pb-24">
        <div className="min-w-0">
          <h1 className="max-w-[12ch] text-[3.25rem] font-extrabold leading-[0.9] sm:text-7xl lg:text-[5.75rem]">
            Search a drug. See what honestly relates to it.
          </h1>
          <div className="mt-8 md:mt-10">
            <SearchSection />
          </div>
          <p className="mt-8 text-lg font-bold md:text-xl">
            Remedi is a natural remedy reference for people who take medication
          </p>
          <p className="mt-2 max-w-[58ch] text-base leading-relaxed md:text-lg">
            Every mapping is labelled Similar use, Complementary or Supportive,
            so you can see what it is actually claiming. None of them is a
            replacement for a prescribed medication. Some medications carry no
            mappings at all: that is a decision, not a gap.
          </p>
          <div
            data-testid="home-plans"
            className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-border pt-5"
          >
            <p className="max-w-[46ch] text-base leading-relaxed">
              A free account gets {PLAN_LIMITS.FREE.maxSearchesPerDay} searches
              a day. Paid plans start at {formatPrice(PLANS.basic.price)} a
              month, and every account can try Premium free for {TRIAL_DAYS}{" "}
              days, no card needed.
            </p>
            <div className="flex items-center gap-5">
              <Button asChild size="lg">
                <Link href="/sign-up">Create a free account</Link>
              </Button>
              <Link
                href="/pricing"
                className="font-bold underline underline-offset-4"
              >
                See plans
              </Link>
            </div>
          </div>
        </div>
        <ExampleResult className="home-example mx-auto w-full max-w-sm" />
      </section>

      <div className="mx-auto max-w-6xl pb-16 empty:hidden">
        <FavoritesSection />
      </div>

      <section
        aria-labelledby="labels-heading"
        className="mx-auto max-w-6xl pb-20 md:pb-28"
      >
        <h2
          id="labels-heading"
          className="text-4xl font-extrabold leading-none sm:text-5xl"
        >
          What a label is allowed to claim
        </h2>
        <dl className="mt-8 grid gap-2 md:grid-cols-3">
          {LABELS.map(({ type, body }) => {
            const meta = REPLACEMENT_TYPE_META[type];
            return (
              <div
                key={type}
                className={cn("rounded-sm p-5 md:p-6", meta.badgeClassName)}
              >
                <dt className="condensed text-3xl font-extrabold leading-none">
                  {meta.label}
                </dt>
                <dd className="mt-3 text-base leading-relaxed">{body}</dd>
              </div>
            );
          })}
        </dl>
      </section>

      <section
        aria-labelledby="demo-heading"
        className="fascia -mx-4 px-4 py-14 md:-mx-8 md:px-8 md:py-20"
      >
        <div className="mx-auto grid max-w-6xl items-end gap-8 lg:grid-cols-[1fr_44rem] lg:gap-12">
          <h2
            id="demo-heading"
            className="text-4xl font-extrabold leading-none sm:text-5xl"
          >
            Every feature, in under two minutes
          </h2>
          <video
            controls
            playsInline
            preload="none"
            poster="/videos/remedi-demo-poster.jpg"
            aria-label="Remedi demo, narrated with captions"
            className="aspect-[16/10] w-full rounded-lg bg-black"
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
        </div>
      </section>

      <section
        aria-labelledby="how-heading"
        className="mx-auto grid max-w-6xl gap-10 py-20 md:py-28 lg:grid-cols-[1fr_1.4fr] lg:gap-16"
      >
        <div>
          <h2
            id="how-heading"
            className="text-4xl font-extrabold leading-none sm:text-5xl"
          >
            How it works
          </h2>
          <p className="mt-4 max-w-[48ch] text-base leading-relaxed">
            Three passes, from curated data to a scored mapping. The pipeline
            prefers reviewed mappings and falls back to public data, never the
            other way round.
          </p>
          <div className="mt-6">
            <OnboardingWrapper />
          </div>
        </div>
        <ol className="rounded-lg bg-card">
          {STEPS.map(({ title, body }, index) => (
            <li
              key={title}
              className="grid grid-cols-[2.25rem_1fr] gap-x-2 border-t border-border p-5 first:border-t-0 md:p-6"
            >
              <span className="condensed tabular text-3xl font-extrabold leading-none">
                {index + 1}
              </span>
              <div>
                <h3 className="text-2xl font-bold leading-none">{title}</h3>
                <p className="mt-2 text-base leading-relaxed text-muted-foreground">
                  {body}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Set like the boxed warning on a package insert. */}
      <section
        aria-labelledby="disclaimer-heading"
        className="mx-auto max-w-6xl pb-20 md:pb-28"
      >
        <div className="border-4 border-foreground bg-card p-6 md:grid md:grid-cols-[1fr_1.4fr] md:gap-16 md:p-8">
          <h2
            id="disclaimer-heading"
            className="text-4xl font-extrabold leading-none"
          >
            Not medical advice
          </h2>
          <p className="mt-3 text-base leading-relaxed md:mt-0">
            This application is for informational purposes only and is not a
            substitute for professional medical advice. Always consult a
            healthcare provider before making changes to your treatment plan.
            Never stop or change a prescribed medication without talking to your
            doctor or pharmacist.
          </p>
        </div>
      </section>
    </main>
  );
}
