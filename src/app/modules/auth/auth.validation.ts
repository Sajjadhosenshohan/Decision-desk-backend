import { z } from "zod";
import { emailField } from "../../../shared/commonValidation";

const loginSchema = z.object({
  email: emailField,
  password: z.string({ required_error: "Password is required" }).min(1, "Password is required").max(72),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const AuthValidation = { loginSchema };
