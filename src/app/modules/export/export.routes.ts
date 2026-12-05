import express from "express";
import { FEATURE } from "../../constants/features";
import { tenantGuard } from "../../middlewares/guards";
import requireFeature from "../../middlewares/requireFeature";
import validateRequest from "../../middlewares/validateRequest";
import { exportControllers } from "./export.controller";
import { ExportValidation } from "./export.validation";

const router = express.Router();

router.get(
  "/decisions",
  ...tenantGuard,
  requireFeature(FEATURE.EXPORT),
  validateRequest({ query: ExportValidation.exportDecisionsQuery }),
  exportControllers.exportDecisions
);

export const exportRoutes = router;
