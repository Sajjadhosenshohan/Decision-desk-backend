import express from "express";
import { platformGuard } from "../../middlewares/guards";
import validateRequest from "../../middlewares/validateRequest";
import { idParams } from "../../../shared/commonValidation";
import { planControllers } from "./plan.controller";
import { PlanValidation } from "./plan.validation";

const router = express.Router();

// Super Admin only
router.get("/", ...platformGuard, planControllers.listPlans);
router.post("/", ...platformGuard, validateRequest({ body: PlanValidation.createPlanSchema }), planControllers.createPlan);
router.patch(
  "/:id",
  ...platformGuard,
  validateRequest({ params: idParams, body: PlanValidation.updatePlanSchema }),
  planControllers.updatePlan
);
router.patch(
  "/:id/features/:key",
  ...platformGuard,
  validateRequest({ params: PlanValidation.featureToggleParams, body: PlanValidation.featureToggleSchema }),
  planControllers.setFeature
);

export const planRoutes = router;
