import { Role } from "@prisma/client";
import authenticate from "./authenticate";
import authorize from "./authorize";
import tenantContext from "./tenantContext";

// Ready-made middleware chains. Routes spread them in front of their handler:
//   router.get("/", ...tenantGuard, controller)
// They are applied per route, never with router.use(), because several modules share a base path.

// Platform management: plans, features, tenants
export const platformGuard = [authenticate, authorize(Role.SUPER_ADMIN)];

// Any signed-in tenant user (Super Admin only for GET, with X-Tenant-Id)
export const tenantGuard = [authenticate, tenantContext];

// Tenant Admin actions. A Super Admin passes only on GET, because tenantContext makes workspaces read-only for them.
export const tenantAdminGuard = [authenticate, tenantContext, authorize(Role.TENANT_ADMIN, Role.SUPER_ADMIN)];
