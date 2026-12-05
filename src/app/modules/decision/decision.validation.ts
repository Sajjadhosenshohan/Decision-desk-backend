import { DecisionStatus } from "@prisma/client";
import { z } from "zod";
import { paginationQuery } from "../../../shared/commonValidation";

const title = z.string({ required_error: "Title is required" }).trim().min(3, "Title must be at least 3 characters").max(200);
const context = z.string({ required_error: "Context is required" }).trim().min(1, "Context is required").max(5000);
const outcome = z.string({ required_error: "Outcome is required" }).trim().min(1, "Outcome is required").max(5000);

const createDecisionSchema = z.object({ title, context, outcome });

const updateDecisionSchema = createDecisionSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, { message: "Send at least one field to update" });

const setStatusSchema = z.object({
  status: z.nativeEnum(DecisionStatus, { errorMap: () => ({ message: "Invalid status" }) }),
});

const listDecisionsQuery = paginationQuery.extend({
  status: z.nativeEnum(DecisionStatus).optional(),
  q: z.string().trim().max(100).optional(),
});

export type CreateDecisionInput = z.infer<typeof createDecisionSchema>;
export type UpdateDecisionInput = z.infer<typeof updateDecisionSchema>;
export type ListDecisionsQuery = z.infer<typeof listDecisionsQuery>;

export const DecisionValidation = { createDecisionSchema, updateDecisionSchema, setStatusSchema, listDecisionsQuery };
