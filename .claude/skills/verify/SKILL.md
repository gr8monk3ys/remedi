---
name: verify
description: Boots Remedi (Next.js dev server on a local Docker Postgres) and checks that /api/health is healthy and /api/search returns seeded remedies for a known drug.
---

# Verify Remedi

Needs Docker (Postgres 16 on host port 5433) and Bun. No Clerk, Stripe or OpenAI keys are needed for these checks.

Export the local database URL first. `.env.local` points at the production database, and step 2 runs `prisma migrate dev`.

```bash
export DATABASE_URL="postgresql://remedi:remedi_dev@localhost:5433/remedi?schema=public"
```

1. Start Postgres and wait for it: `docker-compose up -d postgres`, then `pg_isready -h 127.0.0.1 -p 5433` until it accepts connections.
2. Install, migrate and seed: `bun install --frozen-lockfile && bun run init`. The last line is `The seed command has been executed.`
3. Start the app: `bun run dev -p 3200` (ready when `/api/health` answers).
4. Check it:

   ```bash
   curl -s localhost:3200/api/health
   # 200 {"status":"healthy","timestamp":"...","commit":null}
   curl -s 'localhost:3200/api/search?query=ibuprofen'
   # 200 {"success":true,"data":{"remedies":[{"name":"White Willow Bark",...,"similarityScore":0.78,...
   curl -s -o /dev/null -w '%{http_code}\n' localhost:3200/
   # 200
   ```

   `"status":"unhealthy"` or an empty `remedies` array means the database is not migrated and seeded.

5. Stop: Ctrl-C the dev server, then `docker-compose stop postgres`.

`next dev` writes an untracked `AGENTS.md` at the repo root; delete it, do not commit it.

For a UI change, also open http://localhost:3200, search "ibuprofen" and confirm remedy cards render. The full gate is `bun run verify` (see CLAUDE.md, "Checks").
