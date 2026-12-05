import { Prisma, Role } from "@prisma/client";
import httpStatus from "http-status";
import ApiError from "../../../errors/ApiErrors";
import prisma from "../../../lib/prisma";
import { buildMeta, getPagination } from "../../../shared/pagination";
import { password } from "../../../shared/password";
import { CreateTenantInput, ListTenantsQuery, UpdateTenantInput } from "./tenant.validation";

const tenantSelect = {
  id: true,
  name: true,
  slug: true,
  isActive: true,
  createdAt: true,
  plan: {
    select: {
      id: true,
      name: true,
      features: { select: { feature: { select: { key: true } } } },
    },
  },
  _count: { select: { users: true, decisions: true } },
} satisfies Prisma.TenantSelect;

type TenantRow = Prisma.TenantGetPayload<{ select: typeof tenantSelect }>;

const toTenantDto = (tenant: TenantRow) => ({
  id: tenant.id,
  name: tenant.name,
  slug: tenant.slug,
  isActive: tenant.isActive,
  createdAt: tenant.createdAt,
  plan: { id: tenant.plan.id, name: tenant.plan.name },
  features: tenant.plan.features.map((item) => item.feature.key).sort(),
  userCount: tenant._count.users,
  decisionCount: tenant._count.decisions,
});

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

const assertPlanExists = async (planId: string) => {
  const plan = await prisma.plan.findUnique({ where: { id: planId }, select: { id: true } });
  if (!plan) throw new ApiError(httpStatus.NOT_FOUND, "Plan not found");
};

const listTenants = async (query: ListTenantsQuery) => {
  const { page, limit, skip } = getPagination(query);
  const where: Prisma.TenantWhereInput = query.q
    ? {
        OR: [
          { name: { contains: query.q, mode: "insensitive" } },
          { slug: { contains: query.q, mode: "insensitive" } },
        ],
      }
    : {};

  const [rows, total] = await Promise.all([
    prisma.tenant.findMany({ where, select: tenantSelect, orderBy: { createdAt: "desc" }, skip, take: limit }),
    prisma.tenant.count({ where }),
  ]);
  return { tenants: rows.map(toTenantDto), meta: buildMeta(page, limit, total) };
};

const getTenant = async (id: string) => {
  const tenant = await prisma.tenant.findUnique({ where: { id }, select: tenantSelect });
  if (!tenant) throw new ApiError(httpStatus.NOT_FOUND, "Tenant not found");
  return toTenantDto(tenant);
};

// Creates the workspace and its first Tenant Admin together, or neither
const createTenant = async (input: CreateTenantInput) => {
  await assertPlanExists(input.planId);
  const passwordHash = await password.hash(input.admin.password);
  const slug = input.slug ?? slugify(input.name);
  if (slug.length < 2) throw new ApiError(httpStatus.BAD_REQUEST, "Could not build a slug from the name, please send one");

  const tenantId = await prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.create({
      data: { name: input.name, slug, planId: input.planId },
      select: { id: true },
    });
    await tx.user.create({
      data: {
        tenantId: tenant.id,
        name: input.admin.name,
        email: input.admin.email,
        passwordHash,
        role: Role.TENANT_ADMIN,
      },
    });
    return tenant.id;
  });

  return getTenant(tenantId);
};

const updateTenant = async (id: string, input: UpdateTenantInput) => {
  await getTenant(id);
  if (input.planId) await assertPlanExists(input.planId);
  await prisma.tenant.update({ where: { id }, data: input });
  return getTenant(id);
};

export const tenantServices = { listTenants, getTenant, createTenant, updateTenant };
