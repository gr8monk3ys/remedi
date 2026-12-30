# Remedi

![CI](https://github.com/gr8monk3ys/remedi/actions/workflows/ci.yml/badge.svg)

Search a medication and see the natural remedies related to it: what each is used for, how strong the evidence is, and
known interactions with other medications.

**[remedi.lscaturchio.xyz](https://remedi.lscaturchio.xyz)** · [Glossary](GLOSSARY.md) · [Deployment](docs/DEPLOYMENT.md)

> [!WARNING]
> Remedi is information, not medical advice. Never stop or change a prescribed medication without talking to your
> doctor or pharmacist.

![The interaction checker. Warfarin and ginkgo biloba are entered, and it reports one severe interaction: ginkgo can increase the risk of bleeding](docs/screenshots/interactions.webp)

Each relationship carries one of three labels, **Similar use**, **Complementary** or **Supportive**. None is presented
as a replacement for a prescribed medication.

## What the data is not allowed to say

The interesting part of Remedi is what it refuses. The seed set (85 drugs, 488 remedies, 235 mappings in
[`prisma/seed-data/mappings.ts`](prisma/seed-data/mappings.ts)) is held to pharmacological invariants by
[`__tests__/seed-data/mappings.test.ts`](__tests__/seed-data/mappings.test.ts), so a careless edit fails CI instead of
shipping:

- **Some drugs can never carry the strongest label.** Rescue inhalers, opioids, seizure medication, antibiotics, GLP-1s
  and hormonal contraceptives never show "Similar use" (stored as `Alternative`). Supportive entries are allowed; a
  substitute is a test failure.
- **Some drugs show nothing, on purpose.** Anticoagulants and antiplatelets (warfarin, apixaban, rivaroxaban,
  dabigatran, clopidogrel), quetiapine, and SSRIs (sertraline, fluoxetine, paroxetine, citalopram, escitalopram) have
  zero mappings. Even a "supportive" supplement changes bleeding risk, and natural mood remedies raise serotonin beside
  an SSRI. The empty page says why.
- **Empty is always a decision.** The test pins the list both ways: those drugs must stay unmapped, and every other drug
  must have at least one displayable mapping. An empty page is never a gap.
- **Magnesium is forbidden beside ciprofloxacin.** Divalent cations chelate fluoroquinolones and block absorption.

The same stance holds while the site runs. A remedy that acts on the same thing as the medication gets a "same effect"
warning instead of a friendly label. If the interactions API fails, the page renders an error. It used to fall through
to the empty state and say "no known interactions", which is the one wrong answer a safety checker must never give
([#69](https://github.com/gr8monk3ys/remedi/pull/69)).

## Limits

- An empty interaction check means nothing is recorded. It does not mean the combination is safe, and the page says so.
- The curated interaction list has 48 entries. It will not know everything you take.
- Drugs outside the seed set come from OpenFDA and are matched by rules instead of by a person. The same refusals apply.
- The free plan has five searches a day.

## Run it

You need [Bun](https://bun.sh) and Docker.

```bash
git clone https://github.com/gr8monk3ys/remedi.git && cd remedi
bun install
cp .env.example .env            # defaults work for local dev
docker-compose up -d postgres   # Postgres on localhost:5433
bun run init                    # prisma generate + migrate + seed
bun run dev                     # http://localhost:3000
```

```bash
curl "http://localhost:3000/api/search?query=ibuprofen"
```

Search looks in the local database, then OpenFDA (results are cached back into the database), then a small in-memory
fallback. `bun run import:fda:dry` previews a bulk import; see [`docs/OPENFDA_IMPORT.md`](docs/OPENFDA_IMPORT.md).
`bun run init` offers to reset a database that has drifted, so check first that `DATABASE_URL` is your local one.

## Inside

Next.js 16 (App Router, React 19), TypeScript, Bun, Prisma 7 and PostgreSQL, Tailwind 4, Clerk, Stripe, Resend, Sentry.
OpenAI is optional and powers the AI features.

```
app/api/                search, remedy, interactions, favorites, contributions, admin, webhooks
lib/remedy-matcher.ts   the refusals, and token-overlap scoring
lib/openFDA.ts          FDA client with retry
lib/db/                 all Prisma access
prisma/seed-data/       curated drugs, remedies and mappings
proxy.ts                CSP, CORS and auth-protected routes (Next middleware)
docs/                   DEPLOYMENT.md, OPENFDA_IMPORT.md, PWA.md, SENTRY_ALERTS.md
```

## Check it

```bash
bun run format:check && bun run lint && bun run type-check && bun run knip
bun run test:run        # vitest unit tests (__tests__/)
bun run test:e2e        # playwright (e2e/), needs the database
bun run db:verify && bun run db:integrity && bun run prod:check
```

`bun run verify` runs all of it, stage by stage, as CI does. `test` and `e2e` are the required checks on `main`.

## Licence

GPL-3.0, see [LICENSE](LICENSE).

Informational only, not medical advice. Talk to a physician or pharmacist before changing any medication.

Made by [Lorenzo Scaturchio](https://lscaturchio.xyz).
