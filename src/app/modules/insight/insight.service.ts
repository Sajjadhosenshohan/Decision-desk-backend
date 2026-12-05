import { DecisionStatus, Prisma } from "@prisma/client";
import prisma from "../../../lib/prisma";
import { TenantCtx } from "../../../shared/tenantCtx";

const MONTHS_BACK = 6;

const monthKey = (date: Date) => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;

// Raw SQL skips the tenant-scoped client, so this query filters by tenantId itself.
// Rule for reviewers: every $queryRaw on a tenant table must bind tenantId. See docs/adr/0001-tenant-isolation.md
const countByMonth = (tenantId: string, since: Date) =>
  prisma.$queryRaw<{ month: Date; count: number }[]>(Prisma.sql`
    SELECT date_trunc('month', "createdAt") AS month, COUNT(*)::int AS count
    FROM decisions
    WHERE "tenantId" = ${tenantId}::uuid AND "createdAt" >= ${since}
    GROUP BY 1
    ORDER BY 1
  `);

const getSummary = async (ctx: TenantCtx) => {
  const now = new Date();
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (MONTHS_BACK - 1), 1));

  const [grouped, monthly] = await Promise.all([
    ctx.db.decision.groupBy({ by: ["status"], _count: { _all: true } }),
    countByMonth(ctx.tenantId, since),
  ]);

  const byStatus = Object.fromEntries(Object.values(DecisionStatus).map((status) => [status, 0])) as Record<
    DecisionStatus,
    number
  >;
  grouped.forEach((row) => {
    byStatus[row.status] = row._count._all;
  });

  // Always return the last six months, with zeros for empty ones, so charts need no gap handling
  const counts = new Map(monthly.map((row) => [monthKey(row.month), row.count]));
  const perMonth = Array.from({ length: MONTHS_BACK }, (_, index) => {
    const month = monthKey(new Date(Date.UTC(since.getUTCFullYear(), since.getUTCMonth() + index, 1)));
    return { month, count: counts.get(month) ?? 0 };
  });

  return {
    total: Object.values(byStatus).reduce((sum, value) => sum + value, 0),
    byStatus,
    perMonth,
  };
};

export const insightServices = { getSummary };
