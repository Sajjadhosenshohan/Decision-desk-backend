import { Prisma } from "@prisma/client";

// One query gives the tenant, its plan and the plan's feature keys (see docs/adr/0002-feature-gating.md)
export const tenantContextSelect = {
  id: true,
  name: true,
  slug: true,
  isActive: true,
  plan: {
    select: {
      name: true,
      features: { select: { feature: { select: { key: true } } } },
    },
  },
} satisfies Prisma.TenantSelect;

type TenantRow = Prisma.TenantGetPayload<{ select: typeof tenantContextSelect }>;

export const toTenantContext = (tenant: TenantRow) => ({
  id: tenant.id,
  name: tenant.name,
  slug: tenant.slug,
  planName: tenant.plan.name,
  features: tenant.plan.features.map((item) => item.feature.key),
});

export type TenantContext = ReturnType<typeof toTenantContext>;
