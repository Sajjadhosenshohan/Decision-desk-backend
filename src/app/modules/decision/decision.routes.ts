import express from "express";
import { idParams } from "../../../shared/commonValidation";
import { tenantAdminGuard, tenantGuard } from "../../middlewares/guards";
import validateRequest from "../../middlewares/validateRequest";
import { decisionControllers } from "./decision.controller";
import { DecisionValidation } from "./decision.validation";

const router = express.Router();

router.get("/", ...tenantGuard, validateRequest({ query: DecisionValidation.listDecisionsQuery }), decisionControllers.listDecisions);
router.post("/", ...tenantGuard, validateRequest({ body: DecisionValidation.createDecisionSchema }), decisionControllers.createDecision);
router.get("/:id", ...tenantGuard, validateRequest({ params: idParams }), decisionControllers.getDecision);
// Author or Tenant Admin, checked in the service
router.patch(
  "/:id",
  ...tenantGuard,
  validateRequest({ params: idParams, body: DecisionValidation.updateDecisionSchema }),
  decisionControllers.updateDecision
);
// Admin only. Declared with its own path so it never collides with "/:id".
router.patch(
  "/:id/status",
  ...tenantAdminGuard,
  validateRequest({ params: idParams, body: DecisionValidation.setStatusSchema }),
  decisionControllers.setStatus
);
router.delete("/:id", ...tenantAdminGuard, validateRequest({ params: idParams }), decisionControllers.deleteDecision);

export const decisionRoutes = router;
