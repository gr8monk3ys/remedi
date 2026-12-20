-- A full refund or a lost dispute of the charge that paid for a billing
-- period ends paid access for that period. The period end is recorded so
-- that later Stripe events for the same period cannot grant access again,
-- while a later paid period (a new period end) restores it.
ALTER TABLE "Subscription" ADD COLUMN "accessRevokedForPeriodEnd" TIMESTAMPTZ;
