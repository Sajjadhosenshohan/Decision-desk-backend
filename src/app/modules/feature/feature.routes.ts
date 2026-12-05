import express from "express";
import { platformGuard } from "../../middlewares/guards";
import { featureControllers } from "./feature.controller";

const router = express.Router();

// Super Admin only: the catalog of switchable modules
router.get("/", ...platformGuard, featureControllers.listFeatures);

export const featureRoutes = router;
