#!/usr/bin/env bash
# Goal path: "a stranger can pay, and losing the payment loses the plan."
# Provisions a throwaway Postgres and a local dev server wired to Stripe TEST
# mode, then runs scripts/goal-paid-path.ts: sign up -> checkout -> pay ->
# refund -> cancel -> declined card, each asserted in the database.
#
# Usage: STRIPE_SECRET_KEY=sk_test_... scripts/goal-paid-path.sh
# Needs docker, bun, openssl and curl. Refuses a live key before touching anything.
set -euo pipefail

# First, before any network, docker or file work: test mode or nothing.
if [[ ! "${STRIPE_SECRET_KEY:-}" =~ ^(sk|rk)_test_ ]]; then
  echo "STRIPE_SECRET_KEY is not a test-mode key (expected sk_test_ or rk_test_). Refusing to run against live Stripe." >&2
  exit 1
fi

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PG_CONTAINER="remedi-goal-pg-$$"
DEV_PID=""
DEV_LOG="$(mktemp)"

cleanup() {
  [[ -n "$DEV_PID" ]] && kill -- "-$DEV_PID" 2>/dev/null || true
  docker rm -f "$PG_CONTAINER" >/dev/null 2>&1 || true
  rm -f "$DEV_LOG"
}
trap cleanup EXIT

cd "$ROOT_DIR"

# Portable random port (macOS has no shuf): lo + RANDOM % span.
rand_port() { echo $(($1 + RANDOM % ($2 - $1 + 1))); }

# The price step imports the Prisma client, so a fresh clone needs it generated first.
# Generating never connects; the placeholder URL only stops prisma.config.ts reading .env files.
echo "==> Generate the Prisma client"
DATABASE_URL="postgresql://generate:only@127.0.0.1:1/none" bunx prisma generate >/dev/null

echo "==> Stripe test price (lookup key remedi_basic_monthly)"
export STRIPE_BASIC_MONTHLY_PRICE_ID
STRIPE_BASIC_MONTHLY_PRICE_ID="$(bun scripts/goal-paid-path.ts --price)"
echo "    $STRIPE_BASIC_MONTHLY_PRICE_ID"

echo "==> Local Postgres (docker, random 127.0.0.1 port)"
docker run -d --rm --name "$PG_CONTAINER" -e POSTGRES_USER=remedi -e POSTGRES_PASSWORD=goalpath \
  -e POSTGRES_DB=remedi -p 127.0.0.1::5432 postgres:16-alpine >/dev/null
PG_PORT="$(docker port "$PG_CONTAINER" 5432/tcp | head -1 | sed 's/.*://')"
# Exported so prisma.config.ts never falls back to .env.local (production).
export DATABASE_URL="postgresql://remedi:goalpath@127.0.0.1:$PG_PORT/remedi?schema=public"
PG_READY=""
for _ in $(seq 60); do
  docker exec "$PG_CONTAINER" pg_isready -U remedi -d remedi -h 127.0.0.1 >/dev/null 2>&1 && { PG_READY=1; break; }
  sleep 1
done
[[ -n "$PG_READY" ]] || { echo "Postgres not ready after 60s" >&2; docker logs --tail 40 "$PG_CONTAINER" >&2; exit 1; }
echo "    127.0.0.1:$PG_PORT"

echo "==> Migrate (no seed: the run's user must be the only one)"
bunx prisma migrate deploy >/dev/null

echo "==> Dev server (Clerk mocked, email, Redis and Sentry unset: only Stripe test calls leave this machine)"
APP_PORT="$(rand_port 20000 29999)"
export GOAL_SHEET_PORT
GOAL_SHEET_PORT="$(rand_port 30000 39999)"
export GOAL_BASE_URL="http://127.0.0.1:$APP_PORT"
export GOAL_DEV_LOG="$DEV_LOG"
export STRIPE_WEBHOOK_SECRET="whsec_$(openssl rand -hex 24)"
export CLERK_WEBHOOK_SECRET="whsec_$(openssl rand -base64 32)"
set -m # own process group, so cleanup stops next dev and its workers together
# __NEXT_PROCESSED_ENV stops next dev loading .env* files at all (.env.local
# holds production values); the blanks below are a second guard for the keys
# that would make something leave this machine.
env -i PATH="$PATH" HOME="$HOME" __NEXT_PROCESSED_ENV=true \
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY= CLERK_SECRET_KEY= \
  RESEND_API_KEY= EMAIL_SERVER= UPSTASH_REDIS_REST_URL= UPSTASH_REDIS_REST_TOKEN= \
  NEXT_PUBLIC_SENTRY_DSN= SENTRY_AUTH_TOKEN= LOG_SERVICE_URL= LOG_SERVICE_API_KEY= \
  OPENAI_API_KEY= OPENFDA_API_KEY= HEALTHCHECK_URL= CUSTOMERS_SHEET_TOKEN= \
  NEXT_PUBLIC_GA_ID= NEXT_PUBLIC_PLAUSIBLE_DOMAIN= \
  E2E_LOCAL_AUTH=true E2E_DISABLE_SENTRY=true \
  DATABASE_URL="$DATABASE_URL" \
  STRIPE_SECRET_KEY="$STRIPE_SECRET_KEY" STRIPE_PUBLISHABLE_KEY=pk_test_goal_path_unused \
  STRIPE_WEBHOOK_SECRET="$STRIPE_WEBHOOK_SECRET" \
  STRIPE_BASIC_MONTHLY_PRICE_ID="$STRIPE_BASIC_MONTHLY_PRICE_ID" \
  CLERK_WEBHOOK_SECRET="$CLERK_WEBHOOK_SECRET" \
  CUSTOMER_WELCOME_ENABLED=true CUSTOMERS_SHEET_WEBHOOK_URL="http://127.0.0.1:$GOAL_SHEET_PORT" \
  NEXT_PUBLIC_APP_URL="$GOAL_BASE_URL" NEXT_TELEMETRY_DISABLED=1 \
  "$ROOT_DIR/node_modules/.bin/next" dev --webpack -H 127.0.0.1 -p "$APP_PORT" >"$DEV_LOG" 2>&1 &
DEV_PID=$!
set +m
APP_READY=""
for _ in $(seq 240); do
  [[ "$(curl -s -o /dev/null -w '%{http_code}' "$GOAL_BASE_URL/api/health")" != 000 ]] && { APP_READY=1; break; }
  kill -0 "$DEV_PID" 2>/dev/null || { cat "$DEV_LOG"; exit 1; }
  sleep 1
done
[[ -n "$APP_READY" ]] || { echo "dev server not ready after 240s" >&2; tail -40 "$DEV_LOG" >&2; exit 1; }
echo "    $GOAL_BASE_URL"

echo "==> Goal path"
bun scripts/goal-paid-path.ts || { echo "--- dev server log (tail) ---"; tail -60 "$DEV_LOG"; exit 1; }
