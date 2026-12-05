import { DecisionStatus, Prisma } from "@prisma/client";

export const decisionSelect = {
  id: true,
  title: true,
  context: true,
  outcome: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  author: { select: { id: true, name: true } },
} satisfies Prisma.DecisionSelect;

// Allowed status moves. A rejected decision can be reopened, an accepted one can be replaced later.
export const STATUS_TRANSITIONS: Record<DecisionStatus, DecisionStatus[]> = {
  PROPOSED: ["ACCEPTED", "REJECTED"],
  ACCEPTED: ["SUPERSEDED"],
  REJECTED: ["PROPOSED"],
  SUPERSEDED: [],
};
