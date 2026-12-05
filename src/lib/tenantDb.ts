import prisma from "./prisma";

// Models that belong to one tenant. Every operation on them is forced to carry the tenantId.
// See docs/adr/0001-tenant-isolation.md
const TENANT_MODELS = new Set(["User", "Decision", "Vote"]);

// Operations that take a `where`: the filter is merged with { tenantId }.
const WHERE_OPERATIONS = new Set([
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "findUnique",
  "findUniqueOrThrow",
  "count",
  "aggregate",
  "groupBy",
  "update",
  "updateMany",
  "delete",
  "deleteMany",
]);

type AnyArgs = Record<string, any>;

/**
 * Returns a Prisma client bound to one tenant.
 *
 * - Reads, updates and deletes get `tenantId` added to their `where`, so a record of another tenant
 *   looks like it does not exist.
 * - Creates get `tenantId` written into the data, replacing anything the caller passed.
 * - Any other operation on a tenant model is rejected, so a new operation cannot bypass the filter by accident.
 *
 * Nested reads (`include` / `select` of a relation) are not filtered. Only include relations that are
 * tenant-safe by construction, such as a decision's author, which always shares the decision's tenant.
 */
export const forTenant = (tenantId: string) =>
  prisma.$extends({
    name: "tenantScope",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!TENANT_MODELS.has(model)) return query(args);

          const scoped: AnyArgs = { ...(args as AnyArgs) };

          if (WHERE_OPERATIONS.has(operation)) {
            scoped.where = { ...scoped.where, tenantId };
          } else if (operation === "create") {
            scoped.data = { ...scoped.data, tenantId };
          } else if (operation === "createMany" || operation === "createManyAndReturn") {
            scoped.data = Array.isArray(scoped.data)
              ? scoped.data.map((row: AnyArgs) => ({ ...row, tenantId }))
              : { ...scoped.data, tenantId };
          } else if (operation === "upsert") {
            scoped.where = { ...scoped.where, tenantId };
            scoped.create = { ...scoped.create, tenantId };
          } else {
            throw new Error(`Operation "${operation}" is not allowed on tenant-scoped model ${model}`);
          }

          return query(scoped as typeof args);
        },
      },
    },
  });

export type TenantDb = ReturnType<typeof forTenant>;
