/**
 * Privacy Policy Page
 *
 * Discloses data collection, use, and protection practices.
 * Required for GDPR, CCPA, and general privacy compliance.
 */

import { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/contact";

/**
 * The date this policy last changed, in ISO form.
 *
 * This used to render `new Date()`, so all three legal pages claimed to have
 * been updated today, every day. That defeats section 9 below, which promises
 * to signal changes by updating this date — a signal that is permanently on
 * carries no information — and a misdated legal document is a defect in its
 * own right. Change it when, and only when, the text above changes.
 */
const LAST_UPDATED = "2026-12-26";

export const metadata: Metadata = pageMetadata({
  path: "/legal/privacy",
  title: "Privacy Policy",
  description:
    "Learn how Remedi collects, uses, and protects your personal information.",
});

export default function PrivacyPolicyPage() {
  return (
    <>
      <div className="mx-auto max-w-3xl px-4 pt-32 pb-20 md:px-8">
        <h1 className="text-4xl font-extrabold leading-none sm:text-5xl">
          Privacy Policy
        </h1>
        <p className="mt-3 mb-12 tabular text-xs text-muted-foreground">
          Last updated:{" "}
          {new Date(`${LAST_UPDATED}T00:00:00Z`).toLocaleDateString("en-US", {
            month: "long",
            day: "numeric",
            year: "numeric",
            timeZone: "UTC",
          })}
        </p>

        <div className="max-w-none">
          <section className="mb-10 border-t border-border pt-8">
            <h2 className="mb-3 text-3xl font-extrabold leading-none">
              1. Introduction
            </h2>
            <p className="mb-4 leading-relaxed text-muted-foreground">
              Welcome to Remedi. We respect your privacy and are committed to
              protecting your personal data. This privacy policy explains how we
              collect, use, and safeguard your information when you use our
              service.
            </p>
          </section>

          <section className="mb-10 border-t border-border pt-8">
            <h2 className="mb-3 text-3xl font-extrabold leading-none">
              2. Information We Collect
            </h2>
            <h3 className="text-xl font-medium mb-3">
              2.1 Information You Provide
            </h3>
            <ul className="mb-4 list-disc space-y-1 pl-6 leading-relaxed text-muted-foreground">
              <li>
                Account information (email, name) when you sign in with OAuth
                providers
              </li>
              <li>Search queries you enter</li>
              <li>Favorites and saved remedies</li>
              <li>Any feedback or communications you send us</li>
            </ul>

            <h3 className="text-xl font-medium mb-3">
              2.2 Health Information You Choose to Provide
            </h3>
            <p className="mb-4 leading-relaxed text-muted-foreground">
              Some features ask for information about your health. These
              features are optional — the search, comparison and interaction
              tools work without them — and we only hold what you enter:
            </p>
            <ul className="mb-4 list-disc space-y-1 pl-6 leading-relaxed text-muted-foreground">
              <li>
                <strong>Health profile:</strong> allergies, medical conditions
                and dietary preferences
              </li>
              <li>
                <strong>Medication cabinet:</strong> the medications and
                supplements you add, including dosage and schedule
              </li>
              <li>
                <strong>Remedy journal:</strong> symptoms, side effects, mood,
                energy and sleep entries you record
              </li>
              <li>
                <strong>Reports:</strong> summaries generated from the above at
                your request
              </li>
            </ul>
            <div className="mb-4 rounded-lg border border-transparent bg-severity-mild p-4">
              <p className="leading-relaxed text-warning">
                <strong>This is special category data.</strong> Under UK and EU
                GDPR (Article 9), information about your health receives extra
                protection. We process it only on the basis of your explicit
                consent, given when you choose to fill in one of these features,
                and only to provide that feature back to you. You can withdraw
                consent at any time by deleting the entries or your account,
                which erases them. We do not use health information for
                advertising, we do not sell it, and we do not use it to train
                any model.
              </p>
            </div>

            <h3 className="text-xl font-medium mb-3">
              2.3 Information Collected Automatically
            </h3>
            <ul className="mb-4 list-disc space-y-1 pl-6 leading-relaxed text-muted-foreground">
              <li>Usage data (pages visited, search patterns)</li>
              <li>Device information (browser type, operating system)</li>
              <li>IP address and approximate location</li>
              <li>Cookies and similar tracking technologies</li>
            </ul>
          </section>

          <section className="mb-10 border-t border-border pt-8">
            <h2 className="mb-3 text-3xl font-extrabold leading-none">
              3. How We Use Your Information
            </h2>
            <ul className="mb-4 list-disc space-y-1 pl-6 leading-relaxed text-muted-foreground">
              <li>Provide and improve our services</li>
              <li>Personalize your experience and recommendations</li>
              <li>Analyze usage patterns to improve the platform</li>
              <li>Communicate with you about updates or support</li>
              <li>Ensure security and prevent abuse</li>
            </ul>
          </section>

          <section className="mb-10 border-t border-border pt-8">
            <h2 className="mb-3 text-3xl font-extrabold leading-none">
              4. Data Sharing
            </h2>
            <p className="mb-4 leading-relaxed text-muted-foreground">
              We do not sell your personal data. We may share information with:
            </p>
            <ul className="mb-4 list-disc space-y-1 pl-6 leading-relaxed text-muted-foreground">
              <li>
                Service providers who help us operate (hosting, analytics)
              </li>
              <li>OAuth providers for authentication (Google, GitHub)</li>
              <li>
                AI service providers (OpenAI) to answer searches, check remedies
                against the medications in your cabinet, and write the reports
                you ask for. When you include them in a report, this sends the
                names of your cabinet medications and a summary of your journal
                (how many remedies you track and your average rating). It never
                sends your name or email.
              </li>
              <li>Law enforcement when required by law</li>
            </ul>
          </section>

          <section className="mb-10 border-t border-border pt-8">
            <h2 className="mb-3 text-3xl font-extrabold leading-none">
              5. Data Security
            </h2>
            <p className="mb-4 leading-relaxed text-muted-foreground">
              We implement appropriate security measures to protect your data,
              including:
            </p>
            <ul className="mb-4 list-disc space-y-1 pl-6 leading-relaxed text-muted-foreground">
              <li>Encryption in transit (HTTPS)</li>
              <li>Secure authentication via OAuth</li>
              <li>Regular security audits</li>
              <li>Access controls for our team</li>
            </ul>
          </section>

          <section className="mb-10 border-t border-border pt-8">
            <h2 className="mb-3 text-3xl font-extrabold leading-none">
              6. Your Rights
            </h2>
            <p className="mb-4 leading-relaxed text-muted-foreground">
              Depending on your location, you may have the right to:
            </p>
            <ul className="mb-4 list-disc space-y-1 pl-6 leading-relaxed text-muted-foreground">
              <li>Access your personal data</li>
              <li>Correct inaccurate data</li>
              <li>Delete your account and data</li>
              <li>Export your data</li>
              <li>Opt out of certain data processing</li>
            </ul>
          </section>

          <section className="mb-10 border-t border-border pt-8">
            <h2 className="mb-3 text-3xl font-extrabold leading-none">
              7. Cookies
            </h2>
            <p className="mb-4 leading-relaxed text-muted-foreground">
              We use essential cookies for authentication and session
              management. These are required for the service to work and cannot
              be switched off.
            </p>
            <p className="mb-4 leading-relaxed text-muted-foreground">
              To count page visits we use Vercel Web Analytics, which sets no
              cookies and collects no personal data. For analytics we may also
              use Plausible, which is cookieless and collects no personal data,
              and Google Analytics, which does set cookies.{" "}
              <strong>Google Analytics runs only if you accept</strong> in the
              cookie banner; decline it and it is never loaded. You can change
              your mind at any time by clearing this site&rsquo;s data in your
              browser, and you can control cookies through your browser
              settings.
            </p>
            <p className="mb-4 leading-relaxed text-muted-foreground">
              We do not record your screen. Our error monitoring captures
              diagnostic details about failures — the error, the page it
              happened on, and technical context — but session replay is
              switched off, so the contents of your health profile, medication
              cabinet and journal are not captured.
            </p>
          </section>

          <section className="mb-10 border-t border-border pt-8">
            <h2 className="mb-3 text-3xl font-extrabold leading-none">
              8. Children&rsquo;s Privacy
            </h2>
            <p className="mb-4 leading-relaxed text-muted-foreground">
              Our service is not intended for children under 13. We do not
              knowingly collect personal information from children. If you
              believe a child has provided us with personal data, please contact
              us.
            </p>
          </section>

          <section className="mb-10 border-t border-border pt-8">
            <h2 className="mb-3 text-3xl font-extrabold leading-none">
              9. Changes to This Policy
            </h2>
            <p className="mb-4 leading-relaxed text-muted-foreground">
              We may update this privacy policy from time to time. We will
              notify you of significant changes by posting the new policy on
              this page and updating the &ldquo;Last updated&rdquo; date.
            </p>
          </section>

          <section className="mb-10 border-t border-border pt-8">
            <h2 className="mb-3 text-3xl font-extrabold leading-none">
              10. Contact Us
            </h2>
            <p className="mb-4 leading-relaxed text-muted-foreground">
              If you have questions about this privacy policy or your data,
              please contact us at:
            </p>
            <p className="text-foreground">Email: {SUPPORT_EMAIL}</p>
          </section>
        </div>

        <div className="mt-12 pt-8 border-t border-border">
          <Link
            href="/"
            className="text-primary underline-offset-4 hover:underline"
          >
            &larr; Back to Home
          </Link>
        </div>
      </div>
    </>
  );
}
