import { DecisionStatus } from "@prisma/client";
import { z } from "zod";

const exportDecisionsQuery = z.object({ status: z.nativeEnum(DecisionStatus).optional() });

export type ExportDecisionsQuery = z.infer<typeof exportDecisionsQuery>;

export const ExportValidation = { exportDecisionsQuery };
