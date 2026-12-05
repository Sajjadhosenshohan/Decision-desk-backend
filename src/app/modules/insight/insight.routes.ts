import express from "express";
import { FEATURE } from "../../constants/features";
import { tenantGuard } from "../../middlewares/guards";
import requireFeature from "../../middlewares/requireFeature";
import { insightControllers } from "./insight.controller";

const router = express.Router();

router.get("/summary", ...tenantGuard, requireFeature(FEATURE.INSIGHTS), insightControllers.getSummary);

export const insightRoutes = router;
