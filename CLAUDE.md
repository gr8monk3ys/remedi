# CLAUDE.md

Remedi: Next.js 16 (App Router, React 19, TypeScript strict) app that maps
pharmaceuticals to natural remedies. Bun, Prisma 7 + PostgreSQL, Tailwind 4,
Clerk auth, Stripe, Resend, OpenAI (optional), Sentry. Live at
https://remedi.lscaturchio.xyz (also served at remedi.vivancedata.com;
canonicals point at the lscaturchio host, `PRODUCTION_URL` in `lib/url.ts`).

## How we work

`.claude/settings.json` loads four plugins from the `lorenzos-claude-code`
marketplace (gr8monk3ys/skills), in every clone and every cloud session. Use
them every time, not only when one happens to trigger:

- **Matt Pocock's skills** (`mattpocock-skills`) for the engineering process:
  `grilling` before building something new, `tdd` for any behaviour change,
  `diagnosing-bugs` for bugs, `code-review` before calling work done and `pr`
  for the PR body. Prefer them over overlapping skills from other plugins.
- **Impeccable** for any UI, layout, styling or on-screen copy: run
  `/impeccable critique` or `/impeccable audit` on it before you're done.
- **Ponytail** is always on: the simplest code that works, no unrequested
  abstractions or dependencies. Run `ponytail-review` on the diff before
  opening a PR and cut what the task didn't need.
- **Tests:** `./scripts/verify` is the fast gate (format, lint, types, unit
  tests; no database). A hook runs it before a session can finish and won't
  let it end while it fails. Still run `bun run verify` before a PR, as
  "Checks" says. Never skip, weaken or delete a test to get it green.

## Run

    docker-compose up -d postgres        # Postgres on localhost:5433
    cp .env.example .env
    bun install && bun run init          # prisma generate + migrate + seed
    bun run dev                          # http://localhost:3000

## Checks

Run `bun run verify` before opening a PR (needs the local Postgres, migrated and
seeded). It is what CI runs, stage by stage:

    bun run verify:check   # job test: db:verify, db:integrity, format, lint, type-check (+ tests), knip, unit + integration tests
    bun run verify:build   # job build: next build + Tailwind-in-CSS check
    bun run verify:e2e     # job e2e: playwright, e2e/
    bun run prod:check     # job readiness

Paste the evidence lines into the PR body under "Evidence":
`python3 scripts/verify_summary.py unit reports/unit.json` (likewise
`integration`, and `e2e reports/e2e.json`). CI writes the same `VERIFY stage=...`
lines to its job summaries and uploads Playwright screenshots + traces as the
`ui-evidence` artifact. The Lighthouse job (`bun run lighthouse:ci` against a
running build) is not part of `verify`.

## Where things live

- `app/api/search/route.ts` — search: DB first, then OpenFDA (`lib/openFDA.ts`), cached back to DB.
- `lib/remedy-matcher.ts` — token-overlap scoring; `MIN_DISPLAY_SIMILARITY` hides weak mappings.
- `prisma/seed-data/` — curated drugs, remedies, mappings. Safety rules for the
  mappings are enforced by `__tests__/seed-data/mappings.test.ts`: no
  "Alternative" label for rescue/opioid/seizure/antibiotic/incretin/contraceptive
  drugs, anticoagulants deliberately unmapped, no magnesium beside ciprofloxacin.
- `lib/db/` — all Prisma access. `lib/validations/` — Zod schemas for route input.
- `lib/api/response.ts` — every route returns `{ success, data | error }`.
- `proxy.ts` — Next middleware: CSP, CORS, auth-protected paths.
- `components/interactions/` — interaction checker; an API failure must render
  as an error, never as "no known interactions".

## Gotchas

- `type-check` and `knip` need a `DATABASE_URL` only to run `prisma generate`; the scripts default one.
- `release-please` publishes from `main`; CHANGELOG.md is generated, don't hand-edit.
- Husky pre-commit runs lint-staged and `type-check`.
- **`.env.local` points `DATABASE_URL` at the production Neon database.** So
  `bun run init` — which runs `prisma migrate dev` — offers to reset production
  when it finds migration drift. Export the local URL before any
  Prisma command that writes:
  `export DATABASE_URL="postgresql://remedi:remedi_dev@localhost:5433/remedi?schema=public"`
- **Re-run `format:write` on a release PR immediately before merging it, not
  when it opens.** release-please rewrites CHANGELOG.md whenever another PR
  merges while the release PR is open, which silently discards an earlier
  formatting fix. `format:check` globs root `*.md`, so the regenerated file
  fails main's own gate and blocks every PR behind it. Fixed three times now: #76,
  then twice for 1.2.0.

## Agent skills

### Issue tracker

GitHub Issues on `gr8monk3ys/remedi`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical roles, label string equal to role name. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Module boundaries

Folders under `lib/` are deep modules: see [lib/README.md](./lib/README.md) before importing from a subfolder.
