import express from "express";
import config from "../../../config";
import authenticate from "../../middlewares/authenticate";
import rateLimiter from "../../middlewares/rateLimiter";
import validateRequest from "../../middlewares/validateRequest";
import { authControllers } from "./auth.controller";
import { AuthValidation } from "./auth.validation";

const router = express.Router();

router.post(
  "/login",
  rateLimiter(config.rate_limit.auth_window_minutes, config.rate_limit.auth_max_requests),
  validateRequest({ body: AuthValidation.loginSchema }),
  authControllers.login
);
router.get("/me", authenticate, authControllers.getMe);

export const authRoutes = router;
