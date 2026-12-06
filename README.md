# DecisionDesk API

Multi-tenant SaaS backend for **DecisionDesk**, a shared log of team decisions (what was decided, why, by whom, and its status). Built as a modular monolith with Express, TypeScript, Prisma and PostgreSQL.

- **Tenant isolation:** shared database, every tenant-owned row carries `tenantId`, and a scoped Prisma client adds the filter to every query ([ADR-0001](docs/adr/0001-tenant-isolation.md)).
- **Plans and feature gating:** the Super Admin switches modules on and off per plan. The API enforces it on every request ([ADR-0002](docs/adr/0002-feature-gating.md)).
- **Auth:** JWT, bcrypt, three roles: Super Admin, Tenant Admin, Member ([ADR-0003](docs/adr/0003-auth-and-roles.md)).
- **Quality:** Zod validation on every input, one error shape, rate limits, Helmet, CORS allow-list, 20 integration tests, Postman collection with 50 assertions.

Frontend: [Decision-desk-frontend](https://github.com/Sajjadhosenshohan/Decision-desk-frontend)

## The problem it solves

Teams make important decisions in chat threads and meetings: which database to use, who may approve payments, whether to drop a feature. Months later nobody remembers **why** it was decided, **who** decided, or whether it was **reversed**. New hires repeat old arguments and audits turn into archaeology.

DecisionDesk is the single place where a team writes each decision down: the **context** (what situation led to it), the **outcome** (what was decided), the **owner**, and a **status** (proposed, accepted, rejected, superseded).

It is built as a **multi-tenant SaaS**. Many companies (tenants) use one deployment and each sees only its own data. The platform owner sells **plans** (Free, Pro, Enterprise) and decides which modules each plan includes: voting, insights, CSV export. That is the part this project demonstrates: strict tenant isolation, role-based access, and plan-based feature gating enforced by the API.

## Live

| | URL |
|---|---|
| Frontend | https://decision-desk-frontend.vercel.app |
| API base | https://decision-desk-backend.vercel.app/api/v1 |
| Health check | https://decision-desk-backend.vercel.app/health |
| API docs | [Postman collection](postman/DecisionDesk.postman_collection.json): import it and set `baseUrl` to the API base above |

Sign-in accounts are listed under *Test accounts* below.


## Contents

1. [Live](#live)
2. [The problem it solves](#the-problem-it-solves)
3. [Test accounts](#test-accounts)
4. [Try it in 5 minutes](#try-it-in-5-minutes)
5. [How multi-tenancy works](#how-multi-tenancy-works)
6. [Plans and features](#plans-and-features)
7. [Database schema](#database-schema)
8. [API](#api)
9. [Project structure](#project-structure)
10. [Setup](#setup)
11. [Deploy](#deploy-vercel)
12. [Scaling notes](#scaling-notes)

## Test accounts

Created by `npm run db:seed`. Sign in at https://decision-desk-frontend.vercel.app (the login page also has one-click buttons).

| Role | Email | Password | Workspace and plan | What this account can do |
|---|---|---|---|---|
| **Super Admin** | `superadmin@decisiondesk.dev` | `SuperAdmin-2027!` | Platform | Create tenants, change a tenant's plan, suspend a tenant, switch features on or off per plan, open any workspace **read-only** |
| **Tenant Admin** | `admin@acme.test` | `Demo-2027-Pass` | Acme Corp, **Free** | Manage the team, record and edit decisions, change status, delete. No voting, insights or export (plan) |
| Member | `member@acme.test` | `Demo-2027-Pass` | Acme Corp, **Free** | Record decisions, edit own ones. Cannot change status or manage the team |
| **Tenant Admin** | `admin@globex.test` | `Demo-2027-Pass` | Globex Ltd, **Pro** | Everything an admin can, plus **voting** and **insights** |
| Member | `member@globex.test` | `Demo-2027-Pass` | Globex Ltd, **Pro** | Record decisions, **vote**, see **insights** |
| **Tenant Admin** | `admin@initech.test` | `Demo-2027-Pass` | Initech, **Enterprise** | Everything, plus **CSV export** |
| Member | `member@initech.test` | `Demo-2027-Pass` | Initech, **Enterprise** | Record decisions, vote, insights, export |

Three tenants on three different plans, as the brief asks. A Member can never manage the team or move a decision's status, whatever the plan.

## Try it in 5 minutes

1. **Plan gating.** Sign in as `admin@acme.test` (Free). Decisions work. The sidebar shows a lock on *Insights*, the voting panel is locked, *Export CSV* is disabled. Sign in as `admin@globex.test` (Pro): voting and insights work, export is locked. Sign in as `admin@initech.test` (Enterprise): export downloads a CSV.
2. **Roles.** Sign in as `member@globex.test`. There is no *Team* page and no status or delete buttons. Sign in as `admin@globex.test` and you have them.
3. **Switching a feature live.** Sign in as the Super Admin, open *Plans and features*, switch **CSV export** on for **Pro**. In another browser sign in as `admin@globex.test`: export now works, with no new login. Switch it off again.
4. **Tenant switching.** As Super Admin open *Tenants*, choose **Open workspace** on Acme. You see Acme's data with a read-only banner. Any write is refused by the API.
5. **Isolation.** In Postman, run the *8 Isolation checks* folder: a Globex token asking for an Acme decision gets **404**, as if it did not exist.

## How multi-tenancy works

```
Request ──> authenticate ──> tenantContext ──> requireFeature("voting") ──> controller ──> service ──> req.db
            token -> user     which workspace?   does the plan include it?                          scoped Prisma client
            (from the DB)     (never the body)                                                      adds tenantId to every query
```

1. **`authenticate`** verifies the JWT, then loads the user, tenant, plan and feature keys in one query. Role and status are read from the database, so a suspended tenant or deactivated user is blocked on the next request.
2. **`tenantContext`** guarantees `req.tenant` and `req.db`. A tenant user always gets their own tenant. A Super Admin chooses one with the `X-Tenant-Id` header, **read-only** (any write returns 403).
3. **`requireFeature`** returns `403 FEATURE_NOT_IN_PLAN` when the plan lacks the module.
4. **`forTenant(tenantId)`** ([src/lib/tenantDb.ts](src/lib/tenantDb.ts)) returns a Prisma client extension. For `User`, `Decision` and `Vote` it adds `tenantId` to the `where` of every read, update and delete, writes it into every create, and rejects operations it does not know. Services only receive this client, so they cannot forget the filter.
5. Another tenant's record returns **404**, not 403, so IDs reveal nothing.

## Plans and features

| Feature | Free | Pro | Enterprise |
|---|:-:|:-:|:-:|
| Decisions (core, not gateable) | yes | yes | yes |
| `voting` | no | yes | yes |
| `insights` | no | yes | yes |
| `export` | no | no | yes |

The table is data (`plan_features`). The Super Admin changes it with `PATCH /plans/:id/features/:key`, and tenants see the change on their next request.

## Database schema

Full diagram and index reasons: [docs/ERD.md](docs/ERD.md). Prisma schema: [prisma/schema.prisma](prisma/schema.prisma).

| Table | Purpose | Tenant-owned |
|---|---|:-:|
| `plans` | Free, Pro, Enterprise | no |
| `features` | Catalog of switchable modules | no |
| `plan_features` | Which plan has which feature | no |
| `tenants` | One row per organization, with its plan | no |
| `users` | Accounts. `tenantId` is null only for the Super Admin | yes |
| `decisions` | Title, context, outcome, status | yes |
| `votes` | One vote per user per decision | yes |

## API

Base path: `/api/v1`. Every response is `{ success, message, meta, result }`. Every error is `{ success: false, message, code?, errorMessages[] }`.

Import [postman/DecisionDesk.postman_collection.json](postman/DecisionDesk.postman_collection.json) into Postman, set `baseUrl`, and run the folders in order. It contains 46 requests and 50 test assertions, including the gating and isolation checks.

| Method and path | Who | Notes |
|---|---|---|
| `POST /auth/login` | public | rate limited |
| `GET /auth/me` | any user | profile, workspace, plan, feature keys |
| `GET /features` | Super Admin | feature catalog |
| `GET, POST /plans` | Super Admin | |
| `PATCH /plans/:id` | Super Admin | name, price |
| `PATCH /plans/:id/features/:key` | Super Admin | body `{ "enabled": true }` |
| `GET, POST /tenants` | Super Admin | create also makes the first admin |
| `GET, PATCH /tenants/:id` | Super Admin | change plan, suspend |
| `GET, POST /users`, `PATCH /users/:id` | Tenant Admin | own workspace only |
| `GET, POST /decisions`, `GET, PATCH /decisions/:id` | any tenant user | PATCH: author or admin |
| `PATCH /decisions/:id/status` | Tenant Admin | allowed moves are enforced |
| `DELETE /decisions/:id` | Tenant Admin | |
| `GET /decisions/:id/votes`, `PUT, DELETE /decisions/:id/vote` | any tenant user | needs `voting` |
| `GET /insights/summary` | any tenant user | needs `insights` |
| `GET /export/decisions` | any tenant user | needs `export`, CSV |

Super Admin can call tenant routes with `X-Tenant-Id: <tenant uuid>` for **GET** only.

## Project structure

```
src/
  server.ts, app.ts          HTTP server, middleware, routes, error handler
  config/                    the only place that reads process.env
  lib/                       prisma client, tenant-scoped client, tenant context query
  app/
    constants/features.ts    feature keys
    middlewares/             authenticate, authorize, tenantContext, requireFeature, guards, validateRequest
    modules/<name>/          <name>.validation, .service, .controller, .routes (same layout in each)
    routes/index.ts          mounts every module under /api/v1
  errors/                    ApiError, Zod and Prisma error mappers
  shared/                    catchAsync, sendResponse, pagination, JWT, password, request context
prisma/                      schema, migrations, seed
tests/                       integration tests (isolation, gating, roles)
docs/                        PRD, ERD, ADRs
postman/                     collection
```

Layering rule: routes -> controllers -> services -> Prisma. Services never see `req` or `res`.

## Setup

Needs Node 20.19+ (22 recommended, see `.nvmrc`) and PostgreSQL 14+.

```bash
npm install
cp .env.example .env        # then fill DATABASE_URL, JWT_SECRET, SUPER_ADMIN_PASSWORD, DEMO_PASSWORD
npm run db:deploy           # apply migrations
npm run db:seed             # plans, features, Super Admin, three demo tenants
npm run dev                 # http://localhost:5000
npm test                    # integration tests (needs the seeded database)
```

In `.env`, wrap a password in quotes if it contains `#`, otherwise everything after it is treated as a comment.

## Deploy (Vercel)

The API runs as one Vercel Function: `api/index.ts` exports the Express app and `vercel.json` rewrites every path to it.

1. **Database:** in the Vercel dashboard open *Storage*, create a **Neon** (PostgreSQL) database and connect it to this project. Vercel adds `DATABASE_URL` and `DATABASE_URL_UNPOOLED` for you.
2. **Environment variables** on the project:

| Name | Value |
|---|---|
| `JWT_SECRET` | 32+ random characters |
| `NODE_ENV` | `production` |
| `TRUST_PROXY` | `1` |
| `CORS_ORIGINS` | the frontend URL |
| `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`, `DEMO_PASSWORD` | used by the seed |
| `RUN_SEED` | `true` for the first deployment only |

3. Every build runs `scripts/vercel-build.sh`: generate the Prisma client, `prisma migrate deploy` (over the unpooled connection), then the seed when `RUN_SEED=true`.
4. After the first successful deployment set `RUN_SEED` back to `false`.

## Scaling notes

- Every tenant query starts with `tenantId` in a composite index, so reads stay fast as tenants grow.
- The per-request auth query is a primary-key lookup. If it ever shows up in profiles, cache the plan's feature list in memory for a few seconds and clear it when the Super Admin changes a plan.
- The API is stateless, so it scales horizontally. Rate limits are per process today. Use a shared store (Redis) when running several instances.
- Next hardening step for isolation: PostgreSQL Row Level Security as a second wall behind the scoped client.
- The monthly insights query is a bounded aggregate. At large volume, move it to a summary table updated on write.
