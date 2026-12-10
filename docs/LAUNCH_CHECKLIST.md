# Remedi launch checklist

What has to be true before Remedi is sold to strangers, and how to check each item. Facts marked
"checked 2026-12-10" were read from Stripe, Vercel and the code that day.

## Already in place (checked 2026-12-10)

| Item | Where |
| --- | --- |
| Live Stripe prices: Basic $9.99/mo or $95.90/yr, Premium $19.99/mo or $191.90/yr | Stripe live mode, lookup keys `remedi_basic_*`, `remedi_premium_*` |
| Live webhook `https://remedi.vivancedata.com/api/webhooks/stripe`, enabled, checkout and subscription events | Stripe live mode |
| Production has the Stripe key, webhook secret and all four price IDs | Vercel project `remedi`, production |
| One free 7-day Premium trial per account, no card; the same words on pricing, billing and the upgrade modal | `TRIAL_DAYS` in `lib/stripe-config.ts` |
| Migrations run on every production build | `db:migrate:deploy` in `build` (`scripts/migrate-on-deploy.ts`) |
| Vercel Web Analytics, loaded after cookie consent | PR #214 |

## Before sending traffic (engineering)

| Check | How | Passes when |
| --- | --- | --- |
| Production env | `bun run prod:check` with production env | Exits 0 |
| Admin view | `/admin/production` signed in as an admin | Database, Sentry and Upstash all green |
| Health | `bun run health:check:http` against `https://remedi.vivancedata.com` | All checks pass |

## Owner only (real money)

| Check | How | Passes when |
| --- | --- | --- |
| Real purchase | Buy Basic monthly ($9.99) with your own card on production | Checkout completes; `/billing` shows Basic without manual database work |
| Portal | Open the billing portal from `/billing` | It shows the live subscription |
| Cancel | Cancel in the portal | `/billing` shows it ends at period end; Stripe shows no failed webhook deliveries |
| Refund | Refund the $9.99 in Stripe if you want it back | Refund recorded; the account keeps access to period end or loses it, as the terms say |

## After launch

- **Day 1:** Stripe webhook deliveries (no failures), Sentry new issues, the visitor count in Vercel Analytics.
- **Week 1:** visits → sign-ups → trials started → paid. The fleet's weekly product verdict reads visitors and paid subscriptions, and needs 50 visitors a week before it judges price.
- **Stop and fix** if a paid checkout doesn't change the plan, or if the webhook shows failed deliveries.
