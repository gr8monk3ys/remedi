import type { Metadata } from "next";
import { ExampleResult } from "@/components/home/ExampleResult";
import { pageMetadata } from "@/lib/seo";
import { LandingClient } from "./landing-client";

export const metadata: Metadata = pageMetadata({
  path: "/landing",
  title: "Natural Remedies: Evidence and Interactions",
  description:
    "Look up natural remedies related to common pharmaceuticals: what they are used for, how strong the evidence is, and known interactions with medications. Information only, not medical advice.",
});

const FACTS = [
  {
    title: "Every remedy says how it relates",
    body: "Similar use, Complementary or Supportive. The label also says what it does not mean, so a supplement never reads as a swap for a prescription.",
  },
  {
    title: "Every remedy shows its evidence",
    body: "Strong, Moderate, Limited or Traditional use, with the references behind it, so you can check the claim yourself.",
  },
  {
    title: "Check what you take together",
    body: "Add medications and supplements and see the known interactions for every pair, with how severe each one is.",
  },
] as const;

export default function LandingPage() {
  return (
    <main className="px-4 pt-14 md:px-8">
      <section className="mx-auto grid max-w-6xl items-start gap-x-16 gap-y-12 pt-10 pb-16 md:pt-16 md:pb-24 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div>
          <h1 className="text-5xl font-extrabold leading-[0.92] sm:text-6xl lg:text-7xl">
            Clear information on natural remedies, their evidence, and their
            interactions.
          </h1>
          <p className="mt-6 max-w-[56ch] text-lg leading-relaxed">
            Remedi shows how natural remedies relate to the pharmaceuticals you
            take, how strong the evidence is, and where they interact, so you
            can have a better-informed conversation with your doctor or
            pharmacist.
          </p>
          <div className="mt-8">
            <LandingClient />
          </div>
        </div>
        <ExampleResult className="mx-auto w-full max-w-sm" />
      </section>

      <section className="mx-auto max-w-6xl rounded-lg bg-card">
        {FACTS.map(({ title, body }) => (
          <div
            key={title}
            className="grid gap-x-12 gap-y-2 border-t border-border p-6 first:border-t-0 md:grid-cols-[1fr_1.4fr] md:px-8 md:py-9"
          >
            <h2 className="text-3xl font-extrabold leading-none">{title}</h2>
            <p className="text-lg leading-relaxed">{body}</p>
          </div>
        ))}
      </section>

      <section className="fascia -mx-4 mt-20 border-b border-border px-4 py-14 md:-mx-8 md:mt-28 md:px-8 md:py-20">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-4xl font-extrabold leading-none sm:text-5xl">
              Compare, check, and keep track
            </h2>
            <p className="mt-4 max-w-[52ch] text-lg leading-relaxed">
              Compare remedies side by side, check interactions with what you
              already take, and keep a journal of what actually works for you.
            </p>
          </div>
          <LandingClient trackView={false} />
        </div>
      </section>
    </main>
  );
}
