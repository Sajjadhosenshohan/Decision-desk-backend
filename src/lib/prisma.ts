import "../config"; // loads .env before Prisma reads DATABASE_URL
import { PrismaClient } from "@prisma/client";

// One client per process. Use this directly only for platform data (plans, features, tenants, login).
// Tenant-owned data must go through forTenant() in ./tenantDb.ts.
const prisma = new PrismaClient();

export default prisma;
