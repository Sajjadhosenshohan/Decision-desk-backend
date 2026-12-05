import { Role } from "@prisma/client";
import { NextFunction, Request, Response } from "express";
import httpStatus from "http-status";
import { z } from "zod";
import ApiError from "../../errors/ApiErrors";
import prisma from "../../lib/prisma";
import { tenantContextSelect, toTenantContext } from "../../lib/tenantContext";
import { forTenant } from "../../lib/tenantDb";

const READ_ONLY_METHODS = ["GET", "HEAD"];

// Makes sure req.tenant and req.db exist before a tenant route runs. Run it after authenticate.
// Tenant users already have them. A Super Admin picks a workspace with the X-Tenant-Id header,
// and only to read: any write is refused, so platform staff cannot change tenant data by accident.
const tenantContext = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    if (req.user.role !== Role.SUPER_ADMIN) {
      if (!req.tenant) throw new ApiError(httpStatus.FORBIDDEN, "No workspace is linked to this account");
      return next();
    }

    if (!READ_ONLY_METHODS.includes(req.method)) {
      throw new ApiError(
        httpStatus.FORBIDDEN,
        "Super Admin access to a workspace is read-only",
        "READ_ONLY_WORKSPACE"
      );
    }

    const tenantId = z.string().uuid().safeParse(req.header("x-tenant-id"));
    if (!tenantId.success) {
      throw new ApiError(httpStatus.BAD_REQUEST, "The X-Tenant-Id header must contain a valid workspace ID");
    }

    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId.data }, select: tenantContextSelect });
    if (!tenant) throw new ApiError(httpStatus.NOT_FOUND, "Workspace not found");

    req.tenant = toTenantContext(tenant);
    req.db = forTenant(tenant.id);
    next();
  } catch (err) {
    next(err);
  }
};

export default tenantContext;
