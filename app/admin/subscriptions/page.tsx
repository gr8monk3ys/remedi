import { requireAdminPage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SubscriptionTable } from "@/components/admin/SubscriptionTable";
export const dynamic = "force-dynamic";

interface SubscriptionGroupStat {
  plan: string;
  status: string;
  _count: { plan: number };
}

async function getSubscriptions() {
  const [subscriptions, stats] = await Promise.all([
    prisma.subscription.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: { name: true, email: true, image: true },
        },
      },
    }),
    prisma.subscription.groupBy({
      by: ["plan", "status"],
      _count: { plan: true },
    }),
  ]);

  // Calculate stats
  const planCounts = stats.reduce(
    (
      acc: Record<string, { total: number; active: number }>,
      s: SubscriptionGroupStat,
    ) => {
      const entry = (acc[s.plan] ??= { total: 0, active: 0 });
      entry.total += s._count.plan;
      if (s.status === "active") entry.active += s._count.plan;
      return acc;
    },
    {} as Record<string, { total: number; active: number }>,
  );

  return { subscriptions, planCounts };
}

export default async function SubscriptionsPage() {
  // Admin-only: the /admin layout also admits moderators.
  await requireAdminPage();

  const { subscriptions, planCounts } = await getSubscriptions();

  const plans = ["free", "basic", "premium", "enterprise"];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-4xl font-extrabold leading-none sm:text-5xl text-foreground">
          Subscription Management
        </h1>
        <p className="text-muted-foreground mt-1">
          Manage user subscriptions and plans
        </p>
      </div>

      {/* Plan Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {plans.map((plan) => {
          const data = planCounts[plan] || { total: 0, active: 0 };
          const colors = {
            free: "bg-secondary",
            basic: "bg-secondary",
            premium: "bg-secondary",
            enterprise: "bg-secondary",
          };

          return (
            <div
              key={plan}
              className="bg-card rounded-lg p-6 border border-border"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground capitalize">
                    {plan} Plan
                  </p>
                  <p className="text-3xl font-semibold text-foreground mt-1">
                    {data.active}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {data.total} total ({data.total - data.active} inactive)
                  </p>
                </div>
                <div
                  className={`${colors[plan as keyof typeof colors]} w-3 h-3 rounded-full`}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Subscription Table */}
      <SubscriptionTable subscriptions={subscriptions} />
    </div>
  );
}
