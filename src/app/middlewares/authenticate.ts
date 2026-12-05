import { NextFunction, Request, Response } from "express";
import httpStatus from "http-status";
import config from "../../config";
import ApiError from "../../errors/ApiErrors";
import prisma from "../../lib/prisma";
import { tenantContextSelect, toTenantContext } from "../../lib/tenantContext";
import { forTenant } from "../../lib/tenantDb";
import { jwtHelpers } from "../../shared/jwtHelpers";

// Checks "Authorization: Bearer <token>", then loads the user, tenant, plan and feature keys in one query.
// Role and status come from the database, not the token, so a demoted, deactivated or suspended account
// loses access on the next request. See docs/adr/0003-auth-and-roles.md
const authenticate = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const [scheme, token] = (req.headers.authorization || "").split(" ");
    if (scheme !== "Bearer" || !token) {
      throw new ApiError(httpStatus.UNAUTHORIZED, "You are not authorized!");
    }

    let payload;
    try {
      payload = jwtHelpers.verifyToken(token, config.jwt.secret);
    } catch {
      throw new ApiError(httpStatus.UNAUTHORIZED, "Token is invalid or expired! Please login again.");
    }
    if (typeof payload.id !== "string") {
      throw new ApiError(httpStatus.UNAUTHORIZED, "Token is invalid or expired! Please login again.");
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        tenantId: true,
        tenant: { select: tenantContextSelect },
      },
    });

    if (!user || !user.isActive) {
      throw new ApiError(httpStatus.UNAUTHORIZED, "Account is not available");
    }
    if (user.tenant && !user.tenant.isActive) {
      throw new ApiError(httpStatus.FORBIDDEN, "This workspace is suspended", "TENANT_SUSPENDED");
    }

    req.user = { id: user.id, name: user.name, email: user.email, role: user.role, tenantId: user.tenantId };

    // Tenant users always get their own tenant, taken from the database and never from the request.
    if (user.tenant) {
      req.tenant = toTenantContext(user.tenant);
      req.db = forTenant(user.tenant.id);
    }
    next();
  } catch (err) {
    next(err);
  }
};

export default authenticate;
