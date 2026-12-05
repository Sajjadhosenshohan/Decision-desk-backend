import express from "express";
import { idParams } from "../../../shared/commonValidation";
import { platformGuard } from "../../middlewares/guards";
import validateRequest from "../../middlewares/validateRequest";
import { tenantControllers } from "./tenant.controller";
import { TenantValidation } from "./tenant.validation";

const router = express.Router();

// Super Admin only
router.get("/", ...platformGuard, validateRequest({ query: TenantValidation.listTenantsQuery }), tenantControllers.listTenants);
router.post("/", ...platformGuard, validateRequest({ body: TenantValidation.createTenantSchema }), tenantControllers.createTenant);
router.get("/:id", ...platformGuard, validateRequest({ params: idParams }), tenantControllers.getTenant);
router.patch(
  "/:id",
  ...platformGuard,
  validateRequest({ params: idParams, body: TenantValidation.updateTenantSchema }),
  tenantControllers.updateTenant
);

export const tenantRoutes = router;
