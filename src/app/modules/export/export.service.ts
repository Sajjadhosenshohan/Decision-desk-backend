import { DecisionStatus } from "@prisma/client";
import { TenantCtx } from "../../../shared/tenantCtx";

const MAX_ROWS = 5000;
const HEADERS = ["id", "title", "status", "author", "created_at", "context", "outcome"];

// Escapes one CSV cell. A cell starting with = + - @ would run as a formula in Excel or Sheets,
// so it gets a leading apostrophe (CSV injection).
const csvCell = (value: unknown) => {
  let text = value instanceof Date ? value.toISOString() : String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const buildDecisionsCsv = async (ctx: TenantCtx, status?: DecisionStatus) => {
  const decisions = await ctx.db.decision.findMany({
    where: { status },
    select: {
      id: true,
      title: true,
      status: true,
      createdAt: true,
      context: true,
      outcome: true,
      author: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: MAX_ROWS,
  });

  const rows = decisions.map((d) =>
    [d.id, d.title, d.status, d.author.name, d.createdAt, d.context, d.outcome].map(csvCell).join(",")
  );
  return [HEADERS.join(","), ...rows].join("\r\n");
};

export const exportServices = { buildDecisionsCsv };
