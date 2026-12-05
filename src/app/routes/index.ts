import express from "express";
import { authRoutes } from "../modules/auth/auth.routes";
import { decisionRoutes } from "../modules/decision/decision.routes";
import { exportRoutes } from "../modules/export/export.routes";
import { featureRoutes } from "../modules/feature/feature.routes";
import { insightRoutes } from "../modules/insight/insight.routes";
import { planRoutes } from "../modules/plan/plan.routes";
import { tenantRoutes } from "../modules/tenant/tenant.routes";
import { userRoutes } from "../modules/user/user.routes";
import { voteRoutes } from "../modules/vote/vote.routes";

const router = express.Router();

// Feature modules are registered here as they are built
const moduleRoutes: { path: string; route: express.Router }[] = [
  { path: "/auth", route: authRoutes },
  { path: "/features", route: featureRoutes },
  { path: "/plans", route: planRoutes },
  { path: "/tenants", route: tenantRoutes },
  { path: "/users", route: userRoutes },
  { path: "/decisions", route: decisionRoutes },
  { path: "/decisions", route: voteRoutes }, // /decisions/:id/vote, gated by the "voting" feature
  { path: "/insights", route: insightRoutes },
  { path: "/export", route: exportRoutes },
];

moduleRoutes.forEach((item) => router.use(item.path, item.route));

export default router;
