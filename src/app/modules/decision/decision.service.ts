import { DecisionStatus, Prisma, Role } from "@prisma/client";
import httpStatus from "http-status";
import ApiError from "../../../errors/ApiErrors";
import { buildMeta, getPagination } from "../../../shared/pagination";
import { TenantCtx } from "../../../shared/tenantCtx";
import { decisionSelect, STATUS_TRANSITIONS } from "./decision.constants";
import { CreateDecisionInput, ListDecisionsQuery, UpdateDecisionInput } from "./decision.validation";

// ctx.db is already limited to the caller's tenant, so none of these queries can see another tenant's decisions.

const getDecisionOrThrow = async (ctx: TenantCtx, id: string) => {
  const decision = await ctx.db.decision.findFirst({ where: { id }, select: decisionSelect });
  if (!decision) throw new ApiError(httpStatus.NOT_FOUND, "Decision not found");
  return decision;
};

const createDecision = (ctx: TenantCtx, input: CreateDecisionInput) =>
  ctx.db.decision.create({
    data: { ...input, tenantId: ctx.tenantId, authorId: ctx.user.id },
    select: decisionSelect,
  });

const listDecisions = async (ctx: TenantCtx, query: ListDecisionsQuery) => {
  const { page, limit, skip } = getPagination(query);
  const where: Prisma.DecisionWhereInput = {
    status: query.status,
    title: query.q ? { contains: query.q, mode: "insensitive" } : undefined,
  };

  const [decisions, total] = await Promise.all([
    ctx.db.decision.findMany({ where, select: decisionSelect, orderBy: { createdAt: "desc" }, skip, take: limit }),
    ctx.db.decision.count({ where }),
  ]);
  return { decisions, meta: buildMeta(page, limit, total) };
};

// The author or a Tenant Admin can edit the text. Status has its own endpoint.
const updateDecision = async (ctx: TenantCtx, id: string, input: UpdateDecisionInput) => {
  const existing = await ctx.db.decision.findFirst({ where: { id }, select: { authorId: true } });
  if (!existing) throw new ApiError(httpStatus.NOT_FOUND, "Decision not found");
  if (existing.authorId !== ctx.user.id && ctx.user.role !== Role.TENANT_ADMIN) {
    throw new ApiError(httpStatus.FORBIDDEN, "Only the author or a workspace admin can edit this decision");
  }
  return ctx.db.decision.update({ where: { id }, data: input, select: decisionSelect });
};

const setStatus = async (ctx: TenantCtx, id: string, status: DecisionStatus) => {
  const existing = await getDecisionOrThrow(ctx, id);
  if (!STATUS_TRANSITIONS[existing.status].includes(status)) {
    throw new ApiError(httpStatus.CONFLICT, `A ${existing.status} decision cannot become ${status}`);
  }
  return ctx.db.decision.update({ where: { id }, data: { status }, select: decisionSelect });
};

const deleteDecision = async (ctx: TenantCtx, id: string) => {
  const { count } = await ctx.db.decision.deleteMany({ where: { id } });
  if (count === 0) throw new ApiError(httpStatus.NOT_FOUND, "Decision not found");
};

export const decisionServices = {
  getDecisionOrThrow,
  createDecision,
  listDecisions,
  updateDecision,
  setStatus,
  deleteDecision,
};
