import { z } from "zod";
import { idParams } from "../../../shared/commonValidation";

const planName = z.string({ required_error: "Plan name is required" }).trim().min(2).max(40);
const priceCents = z.number({ invalid_type_error: "Price must be a number" }).int().min(0).max(10_000_000);

const createPlanSchema = z.object({
  name: planName,
  priceCents: priceCents.default(0),
  featureKeys: z.array(z.string().trim().min(1)).max(50).default([]),
});

const updatePlanSchema = z
  .object({ name: planName.optional(), priceCents: priceCents.optional() })
  .refine((data) => Object.keys(data).length > 0, { message: "Send at least one field to update" });

const featureToggleParams = idParams.extend({ key: z.string().trim().min(1).max(40) });
const featureToggleSchema = z.object({ enabled: z.boolean({ required_error: "enabled is required" }) });

export type CreatePlanInput = z.infer<typeof createPlanSchema>;
export type UpdatePlanInput = z.infer<typeof updatePlanSchema>;

export const PlanValidation = { createPlanSchema, updatePlanSchema, featureToggleParams, featureToggleSchema };
