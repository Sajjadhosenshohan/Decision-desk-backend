# ADR-0001: Tenant isolation with a shared schema and a scoped Prisma client

Status: accepted

## Context

The product serves many organizations from one deployment. A leak between tenants is the worst possible bug. A manual `where: { tenantId }` in every query is easy to forget, and one forgotten filter is a leak.

## Options

1. **Database per tenant.** Strongest isolation, but migrations, connection pools and cost grow with every tenant.
2. **Schema per tenant.** Same problems at a smaller scale.
3. **Shared schema with a `tenantId` column.** One migration path and cheap to run, but isolation depends on code.

## Decision

Option 3, and the "depends on code" part is reduced to a single place.

- `src/lib/tenantDb.ts` returns a Prisma client extension bound to one tenant. It adds `tenantId` to the `where` of every read, update and delete, and writes it into every create, for the tenant-owned models (`User`, `Decision`, `Vote`).
- Services receive that scoped client. They never receive the raw client for tenant data, so they cannot forget the filter.
- The tenant ID comes from the authenticated user's database row, never from the request body or URL. Only a Super Admin may choose a tenant, through the `X-Tenant-Id` header, and only for `GET` requests.
- Cross-tenant lookups return **404, not 403**, so IDs do not reveal what exists in other tenants.
- The raw client is used only for platform data (plans, features, tenants) and in one documented raw SQL query for monthly insights, which binds `tenantId` as a parameter.

## Consequences

- One reviewable file enforces isolation, and it has its own tests (`tests/isolation.test.ts`).
- Raw SQL bypasses the extension, so it needs a code-review rule: every raw query must filter by `tenantId`.
- The next hardening step is PostgreSQL Row Level Security as a second wall behind the code. Not done now, to keep the scope small.
