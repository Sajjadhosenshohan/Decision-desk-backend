import { Request } from "express";
import { TenantDb } from "../lib/tenantDb";

// What a tenant-scoped service needs, built once in the controller.
// Services take this instead of Request, so they stay free of HTTP.
export type TenantCtx = {
  db: TenantDb;
  tenantId: string;
  user: Request["user"];
};

export const getCtx = (req: Request): TenantCtx => ({
  db: req.db,
  tenantId: req.tenant.id,
  user: req.user,
});
