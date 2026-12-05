import { Role } from "@prisma/client";
import { z } from "zod";
import { emailField, nameField, paginationQuery, passwordField } from "../../../shared/commonValidation";

// A tenant can only create tenant roles. SUPER_ADMIN is not in this list on purpose.
const tenantRole = z.enum([Role.TENANT_ADMIN, Role.MEMBER]);

const createUserSchema = z.object({
  name: nameField,
  email: emailField,
  password: passwordField,
  role: tenantRole.default(Role.MEMBER),
});

const updateUserSchema = z
  .object({
    name: nameField.optional(),
    role: tenantRole.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: "Send at least one field to update" });

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type ListUsersQuery = z.infer<typeof paginationQuery>;

export const UserValidation = { createUserSchema, updateUserSchema, listUsersQuery: paginationQuery };
