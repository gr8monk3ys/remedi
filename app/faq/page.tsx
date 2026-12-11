import { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { FAQAccordion } from "./FAQAccordion";
import { SUPPORT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = pageMetadata({
  path: "/faq",
  title: "FAQ",
  description:
    "Frequently asked questions about Remedi, natural remedies, and how to use our platform.",
});

const faqSections = [
  {
    title: "About Remedi",
    items: [
      {
        question: "What is Remedi?",
        answer:
          "Remedi is an information service about natural remedies (herbs, vitamins, minerals, foods) and how they relate to pharmaceuticals and supplements. We use data from the FDA, scientific research, and traditional medicine to show what each remedy is used for, how strong the evidence is, and known interactions with medications. It never suggests replacing a medication.",
      },
      {
        question: "Is Remedi a replacement for medical advice?",
        answer:
          "No. Remedi is for informational purposes only and should not be used as a substitute for professional medical advice, diagnosis, or treatment. Always consult with a qualified healthcare provider before making changes to your medication or health regimen. Never stop or change a prescribed medication without talking to your doctor or pharmacist.",
      },
      {
        question: "How does Remedi work?",
        answer:
          "Search for a pharmaceutical or supplement you're interested in, and Remedi will show natural remedies related to it, each labelled with what that relationship does and does not mean. Each entry includes information about the remedy, its reported benefits, dosage guidelines, the level of scientific evidence, and known interactions. None is presented as a replacement for a medication.",
      },
    ],
  },
  {
    title: "Search & Recommendations",
    items: [
      {
        question: "How do you match pharmaceuticals to natural remedies?",
        answer:
          "We use a combination of ingredient analysis, therapeutic benefit comparison, and AI-powered matching to find natural remedies related to a pharmaceutical. Our system considers the active ingredients, intended uses, and mechanisms of action. Related means overlapping, not interchangeable.",
      },
      {
        question: "What does the AI search feature do?",
        answer:
          "Our AI-powered search understands natural language queries. Instead of just searching for drug names, you can describe your symptoms or health goals (like 'I need help with joint pain' or 'natural sleep aid') and get personalized recommendations based on your specific needs.",
      },
      {
        question: "What do the evidence levels mean?",
        answer:
          "We classify remedies by their level of scientific evidence: Strong (multiple clinical trials), Moderate (limited clinical evidence), Limited (preliminary research), and Traditional (historically used but limited scientific study). This helps you make informed decisions about which remedies to explore further.",
      },
    ],
  },
  {
    title: "Safety & Precautions",
    items: [
      {
        question: "Are natural remedies safe?",
        answer:
          "While natural remedies are generally considered safe, they can still have side effects and interact with medications. Always consult with a healthcare provider before starting any new supplement, especially if you're taking prescription medications, are pregnant, or have underlying health conditions.",
      },
      {
        question: "Can natural remedies interact with medications?",
        answer:
          "Yes, natural remedies can interact with prescription medications. Some common examples include St. John's Wort interacting with antidepressants, and ginkgo biloba interacting with blood thinners. We include precaution information where known, but always verify with your healthcare provider.",
      },
      {
        question: "How do I know if a remedy is right for me?",
        answer:
          "Consider the evidence level, read the precautions, and most importantly, discuss with your healthcare provider. What works for one person may not work for another, and individual factors like allergies, existing conditions, and current medications all play a role.",
      },
    ],
  },
  {
    title: "Data & Privacy",
    items: [
      {
        question: "Where does your data come from?",
        answer:
          "Our data comes from multiple sources including the FDA's drug database, peer-reviewed research, traditional medicine references, and expert contributions. We continuously update our database to include the latest research findings.",
      },
      {
        question: "Do you track my searches?",
        answer:
          "We store search history to improve your experience and provide better recommendations. You can view and clear your search history at any time. We do not sell personal data to third parties. See our Privacy Policy for full details.",
      },
      {
        question: "Is my health information secure?",
        answer:
          "Yes. We use industry-standard encryption and security practices to protect your data. We do not store any sensitive health information beyond your search history and favorites. You can delete your account and all associated data at any time.",
      },
    ],
  },
  {
    title: "Features & Account",
    items: [
      {
        question: "How do I save my favorite remedies?",
        answer:
          "Click the heart icon on any remedy to add it to your favorites. You can access your favorites anytime from your account. Favorites are synced across devices when you're signed in.",
      },
      {
        question: "Do I need an account to use Remedi?",
        answer:
          "No, you can search and browse remedies without an account. However, creating an account lets you save favorites, sync your history across devices, and contribute reviews to help the community.",
      },
      {
        question: "How can I contribute to Remedi?",
        answer:
          "Signed-in users can submit new remedy suggestions and write reviews. All contributions are reviewed by our moderation team before being published to ensure quality and accuracy.",
      },
    ],
  },
];

export default function FAQPage() {
  return (
    <div className="px-4 pt-14 md:px-8">
      <div className="mx-auto max-w-4xl pt-12">
        <PageHeader
          eyebrow="Help"
          title="Frequently Asked Questions"
          description="Answers to common questions about Remedi, natural remedies, and how to read the evidence."
          backHref="/"
          backLabel="Back to Home"
        />

        <main className="py-4">
          {faqSections.map((section, index) => (
            <section
              key={section.title}
              className="grid gap-4 py-10 md:grid-cols-[220px_1fr] md:gap-10"
            >
              <div>
                <p className="eyebrow eyebrow-muted">0{index + 1}</p>
                <h2 className="mt-2 text-lg font-semibold">{section.title}</h2>
              </div>
              <FAQAccordion items={section.items} />
            </section>
          ))}

          {/* Contact Section */}
          <div className="mt-4 mb-16 flex flex-col gap-4 rounded-lg border border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold">Still have questions?</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Can&rsquo;t find what you&rsquo;re looking for? Reach out to our
                support team.
              </p>
            </div>
            <Button asChild>
              <a href={`mailto:${SUPPORT_EMAIL}`}>
                <Mail className="h-4 w-4" />
                Contact Support
              </a>
            </Button>
          </div>
        </main>
      </div>
    </div>
  );
}
