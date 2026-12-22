import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { EVIDENCE_LEVELS } from "@/lib/evidence-levels";
import { EvidenceBadge } from "@/components/remedy/EvidenceBadge";
import { PageHeader } from "@/components/ui/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export const metadata: Metadata = pageMetadata({
  path: "/about",
  title: "About",
  description:
    "Learn how Remedi gives you information on natural remedies: what they are used for, how strong the evidence is, and how they interact with medications.",
});

const SEARCH_STEPS = [
  {
    step: 1,
    title: "Database Search",
    description:
      "We first check our curated database of pharmaceuticals and natural remedy mappings.",
  },
  {
    step: 2,
    title: "FDA API Integration",
    description:
      "If not found locally, we query the OpenFDA database for drug information.",
  },
  {
    step: 3,
    title: "Smart Matching",
    description:
      "Our algorithm scores how a natural remedy's ingredients and uses overlap with a pharmaceutical's. Overlap is information, not a recommendation to switch.",
  },
] as const;

const DATA_SOURCES = [
  "OpenFDA Drug Database",
  "Peer-reviewed research",
  "Traditional medicine references",
  "Expert and community contributions",
] as const;

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-x-12 gap-y-4 border-t border-border-strong py-10 md:grid-cols-[14rem_minmax(0,1fr)]">
      <h2 className="text-3xl font-extrabold leading-none">{title}</h2>
      <div className="min-w-0 text-base leading-relaxed">{children}</div>
    </section>
  );
}

export default function AboutPage(): React.JSX.Element {
  return (
    <div className="px-4 pt-14 md:px-8">
      <div className="mx-auto max-w-6xl pt-12">
        <PageHeader
          title="About Remedi"
          description="Remedi maps pharmaceuticals to natural remedies and shows how strong the evidence behind each one is, so you can weigh your options before talking to your provider."
          backHref="/"
          backLabel="Back to Home"
        />

        <main className="pb-16">
          <Section title="Our Mission">
            <p>
              Remedi gives you evidence-rated information on natural remedies
              and how they relate to, and interact with, pharmaceutical drugs
              and supplements. We believe everyone deserves clear, honest
              information about natural health options, including where the
              evidence is thin.
            </p>
          </Section>

          <Section title="How It Works">
            <p>
              Remedi uses a three-tier search strategy to find the natural
              remedies most related to any pharmaceutical, with their evidence
              levels and known interactions.
            </p>
            <ol className="mt-5 rounded-lg bg-card">
              {SEARCH_STEPS.map(({ step, title, description }) => (
                <li
                  key={step}
                  className="grid grid-cols-[1.75rem_1fr] gap-x-2 border-t border-border p-5 first:border-t-0"
                >
                  <span className="condensed tabular text-2xl font-extrabold leading-none">
                    {step}
                  </span>
                  <div>
                    <h3 className="text-xl font-bold leading-tight">{title}</h3>
                    <p className="mt-1">{description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Section>

          <Section title="Data Sources">
            <p>
              Drug names and ingredients come from OpenFDA. Remedies, evidence
              levels and interactions are drawn from:
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5 font-semibold">
              {DATA_SOURCES.map((label) => (
                <li key={label}>{label}</li>
              ))}
            </ul>
          </Section>

          <Section title="Evidence Levels">
            <p>
              Every remedy in our database is classified by the strength of its
              supporting scientific evidence.
            </p>
            <dl className="mt-5 rounded-lg bg-card">
              {Object.entries(EVIDENCE_LEVELS).map(([key, meta]) => (
                <div
                  key={key}
                  className="grid gap-x-6 gap-y-1 border-t border-border p-5 first:border-t-0 sm:grid-cols-[11rem_1fr]"
                >
                  <dt>
                    <EvidenceBadge level={key} />
                  </dt>
                  <dd>{meta.description}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section title="Disclaimer">
            <Alert variant="warning">
              {/* Inside the h2 "Disclaimer" section, so the title is an h3. */}
              <AlertTitle level={3}>Not medical advice</AlertTitle>
              <AlertDescription>
                Remedi is for informational purposes only and should not replace
                professional medical advice. Always consult with a healthcare
                provider before making changes to your health regimen. Never
                stop or change a prescribed medication without talking to your
                doctor or pharmacist.
              </AlertDescription>
            </Alert>
          </Section>
        </main>
      </div>
    </div>
  );
}
