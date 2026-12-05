import { VoteValue } from "@prisma/client";
import httpStatus from "http-status";
import ApiError from "../../../errors/ApiErrors";
import { TenantCtx } from "../../../shared/tenantCtx";

const assertDecisionExists = async (ctx: TenantCtx, decisionId: string) => {
  const decision = await ctx.db.decision.findFirst({ where: { id: decisionId }, select: { id: true } });
  if (!decision) throw new ApiError(httpStatus.NOT_FOUND, "Decision not found");
};

const getSummary = async (ctx: TenantCtx, decisionId: string) => {
  await assertDecisionExists(ctx, decisionId);

  const [grouped, mine] = await Promise.all([
    ctx.db.vote.groupBy({ by: ["value"], where: { decisionId }, _count: { _all: true } }),
    ctx.db.vote.findFirst({ where: { decisionId, userId: ctx.user.id }, select: { value: true } }),
  ]);

  const count = (value: VoteValue) => grouped.find((row) => row.value === value)?._count._all ?? 0;
  const up = count(VoteValue.UP);
  const down = count(VoteValue.DOWN);
  return { up, down, score: up - down, myVote: mine?.value ?? null };
};

// One vote per person per decision. Voting again changes the vote.
const castVote = async (ctx: TenantCtx, decisionId: string, value: VoteValue) => {
  await assertDecisionExists(ctx, decisionId);
  await ctx.db.vote.upsert({
    where: { decisionId_userId: { decisionId, userId: ctx.user.id } },
    create: { tenantId: ctx.tenantId, decisionId, userId: ctx.user.id, value },
    update: { value },
  });
  return getSummary(ctx, decisionId);
};

const removeVote = async (ctx: TenantCtx, decisionId: string) => {
  await assertDecisionExists(ctx, decisionId);
  await ctx.db.vote.deleteMany({ where: { decisionId, userId: ctx.user.id } });
  return getSummary(ctx, decisionId);
};

export const voteServices = { getSummary, castVote, removeVote };
