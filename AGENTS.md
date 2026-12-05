# AGENTS.md: DecisionDesk backend

Read this first. Load other files only when the task needs them: `docs/PRD.md` (what), `docs/ERD.md` (data), `docs/adr/` (why), `postman/` (API contract).

## What this is

Multi-tenant SaaS API. Shared PostgreSQL, `tenantId` on tenant-owned tables, plan-based feature gating, JWT auth with three roles. Express 4 + TypeScript + Prisma 6 + Zod 3.

## Rules that must not be broken

1. **Tenant data goes through `req.db`** (the scoped client from `src/lib/tenantDb.ts`). Never use the raw `prisma` client for `User`, `Decision` or `Vote` outside platform code (login, tenants, seed).
2. **The tenant ID never comes from the request body or URL.** Only `req.tenant` (from the database), or `X-Tenant-Id` for a Super Admin on GET.
3. **Raw SQL must bind `tenantId`.** See `insight.service.ts`.
4. **Guards are per route**, spread from `middlewares/guards.ts`. Never `router.use(auth)`: several modules share `/decisions`.
5. A gated module needs: a key in `constants/features.ts`, a row in the seed catalog, `requireFeature(KEY)` on every route, a test in `tests/`.
6. Cross-tenant lookups return 404, not 403.

## Layout of a module

`src/app/modules/<name>/` holds `<name>.validation.ts` (Zod, exports input types), `.service.ts` (logic, takes `TenantCtx`, no `req`/`res`), `.controller.ts` (HTTP only, wrapped in `catchAsync`, replies with `sendResponse`), `.routes.ts`. Register it in `app/routes/index.ts`.

## Before and after a change

- Before: read the module and its ADR, write down a plan, get approval for anything that touches schema, auth or isolation.
- After: `npm run typecheck && npm test`. Update `docs/`, the README endpoint table and the Postman collection when behavior changes. A change to a rule above needs a new or updated ADR first.
- Keep it small: no new dependency, abstraction or duplicate helper without a reason written in the PR.

## Commands

`npm run dev`, `npm run typecheck`, `npm test`, `npm run db:migrate` (new migration), `npm run db:deploy`, `npm run db:seed`.
