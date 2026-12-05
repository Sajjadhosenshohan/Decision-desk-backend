import { NextFunction, Request, Response } from "express";
import httpStatus from "http-status";
import ApiError from "../../errors/ApiErrors";
import { FeatureKey } from "../constants/features";

// Blocks the route when the tenant's plan does not include the feature. Run it after tenantContext.
// The UI also hides the feature, but this check is the real control.
const requireFeature = (feature: FeatureKey) => (req: Request, _res: Response, next: NextFunction) => {
  if (!req.tenant.features.includes(feature)) {
    return next(
      new ApiError(
        httpStatus.FORBIDDEN,
        `The "${feature}" feature is not included in the ${req.tenant.planName} plan`,
        "FEATURE_NOT_IN_PLAN"
      )
    );
  }
  next();
};

export default requireFeature;
