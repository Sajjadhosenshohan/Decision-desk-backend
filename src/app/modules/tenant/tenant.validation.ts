import { z } from "zod";
import { emailField, nameField, paginationQuery, passwordField } from "../../../shared/commonValidation";

const slugField = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(40)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens");

const createTenantSchema = z.object({
  name: z.string({ required_error: "Name is required" }).trim().min(2).max(80),
  slug: slugField.optional(),
  planId: z.string({ required_error: "planId is required" }).uuid("Invalid plan ID"),
  admin: z.object({ name: nameField, email: emailField, password: passwordField }),
});

const updateTenantSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    planId: z.string().uuid("Invalid plan ID").optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: "Send at least one field to update" });

const listTenantsQuery = paginationQuery.extend({
  q: z.string().trim().max(80).optional(),
});

export type CreateTenantInput = z.infer<typeof createTenantSchema>;
export type UpdateTenantInput = z.infer<typeof updateTenantSchema>;
export type ListTenantsQuery = z.infer<typeof listTenantsQuery>;

export const TenantValidation = { createTenantSchema, updateTenantSchema, listTenantsQuery };
