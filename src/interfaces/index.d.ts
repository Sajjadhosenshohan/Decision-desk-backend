import { Role } from "@prisma/client";
import { TenantContext } from "../lib/tenantContext";
import { TenantDb } from "../lib/tenantDb";

declare global {
  namespace Express {
    interface Request {
      // Set by the authenticate middleware
      user: { id: string; name: string; email: string; role: Role; tenantId: string | null };
      // Set for tenant users by authenticate, and for a Super Admin by tenantContext (X-Tenant-Id header)
      tenant: TenantContext;
      // Prisma client scoped to req.tenant. Set together with req.tenant.
      db: TenantDb;
    }
  }
}

export {};
