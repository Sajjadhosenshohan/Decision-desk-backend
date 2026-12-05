import express from "express";
import { idParams } from "../../../shared/commonValidation";
import { tenantAdminGuard } from "../../middlewares/guards";
import validateRequest from "../../middlewares/validateRequest";
import { userControllers } from "./user.controller";
import { UserValidation } from "./user.validation";

const router = express.Router();

// Tenant Admin manages the team of their own workspace
router.get("/", ...tenantAdminGuard, validateRequest({ query: UserValidation.listUsersQuery }), userControllers.listUsers);
router.post("/", ...tenantAdminGuard, validateRequest({ body: UserValidation.createUserSchema }), userControllers.createUser);
router.patch(
  "/:id",
  ...tenantAdminGuard,
  validateRequest({ params: idParams, body: UserValidation.updateUserSchema }),
  userControllers.updateUser
);

export const userRoutes = router;
