# DecisionDesk API (Backend)

The backend of **DecisionDesk**, a multi-tenant SaaS where teams write down their decisions: what was decided, why, who decided, and what the status is now.

Built with **Node.js, Express, TypeScript, Prisma and PostgreSQL**.
The frontend is in a separate repo: [Decision-desk-frontend](https://github.com/Sajjadhosenshohan/Decision-desk-frontend).

## Quick links

| What | Link |
|---|---|
| Live API | https://decision-desk-backend.vercel.app/api/v1 |
| **Swagger docs** (try every endpoint in the browser) | https://decision-desk-backend.vercel.app/docs |
| OpenAPI file (JSON) | https://decision-desk-backend.vercel.app/openapi.json |
| **Postman collection** (file in this repo) | [postman/DecisionDesk.postman_collection.json](postman/DecisionDesk.postman_collection.json) |
| Health check | https://decision-desk-backend.vercel.app/health |
| Live frontend | https://decision-desk-frontend.vercel.app |

## Contents

1. [What problem does it solve?](#what-problem-does-it-solve)
2. [Test accounts](#test-accounts)
3. [System design](#system-design)
4. [Multi-tenancy: how data stays separate](#multi-tenancy-how-data-stays-separate)
5. [Plans and feature gating](#plans-and-feature-gating)
6. [Roles](#roles)
7. [Database design](#database-design)
8. [API documentation: Swagger and Postman](#api-documentation-swagger-and-postman)
9. [API endpoints](#api-endpoints)
10. [Project structure](#project-structure)
11. [Run it locally](#run-it-locally)
12. [Tests](#tests)
13. [Deploy](#deploy-vercel)
14. [Scaling notes](#scaling-notes)

## What problem does it solve?

Teams make important decisions in chats and meetings: which database to use, who can approve payments, should we drop a feature. A few months later nobody remembers **why** it was decided, **who** decided it, or if it was **changed later**. New people repeat old arguments.

DecisionDesk is one place to write each decision down:

- **Context**: what was the situation?
- **Outcome**: what did we decide?
- **Owner**: who wrote it?
- **Status**: `PROPOSED`, `ACCEPTED`, `REJECTED` or `SUPERSEDED`.

It is a **multi-tenant SaaS**. Many companies (called *tenants*) use the same running app. Each company sees only its own data. The platform owner (the *Super Admin*) sells plans (Free, Pro, Enterprise) and chooses which features each plan includes.

## Test accounts

Open the [live frontend](https://decision-desk-frontend.vercel.app) and sign in with any of these. The same accounts work on `POST /auth/login` in Swagger and Postman.

| Role | Email | Password | Workspace and plan | What it can do |
|---|---|---|---|---|
| **Super Admin** | `superadmin@decisiondesk.dev` | `SuperAdmin-2027!` | Platform | Create tenants, change a tenant's plan, suspend a tenant, switch features on or off per plan, look into any workspace (read-only) |
| **Tenant Admin** | `admin@acme.test` | `Demo-2027-Pass` | Acme Corp, **Free** | Manage the team, write and edit decisions, change status, delete. **No** voting, insights or export |
| Member | `member@acme.test` | `Demo-2027-Pass` | Acme Corp, **Free** | Write decisions, edit their own. Cannot change status or manage the team |
| **Tenant Admin** | `admin@globex.test` | `Demo-2027-Pass` | Globex Ltd, **Pro** | Everything above, plus **voting** and **insights** |
| Member | `member@globex.test` | `Demo-2027-Pass` | Globex Ltd, **Pro** | Write decisions, vote, see insights |
| **Tenant Admin** | `admin@initech.test` | `Demo-2027-Pass` | Initech, **Enterprise** | Everything, plus **CSV export** |
| Member | `member@initech.test` | `Demo-2027-Pass` | Initech, **Enterprise** | Write decisions, vote, insights, export |

That is 1 Super Admin and 3 tenants on 3 different plans. These are demo accounts with demo data only.

### Try it in 5 minutes (Swagger)

1. Open [/docs](https://decision-desk-backend.vercel.app/docs).
2. Run `POST /auth/login` with `admin@acme.test` and the password. Copy the `token` from the result.
3. Click **Authorize** (top right), paste the token, click Authorize.
4. Call `GET /insights/summary`. You get **403 FEATURE_NOT_IN_PLAN** because Acme is on Free.
5. Log in as `admin@globex.test` (Pro), authorize again, call the same endpoint. You get **200**.
6. As Globex, call `GET /decisions/{id}` with the ID of an Acme decision. You get **404**. Another tenant's data does not exist for you.

## System design

```mermaid
flowchart LR
  B[Browser<br/>Next.js frontend] -->|/api/v1/...| N[Next.js rewrite]
  N --> A[Express API]
  P[Postman / Swagger] --> A
  A --> DB[(PostgreSQL<br/>Neon)]
```

The browser only talks to the frontend. The frontend forwards `/api/v1/*` to this API, so there is no CORS setup and the API address is not exposed.

### What happens on one request

```mermaid
flowchart LR
  R[Request] --> RL[Rate limit]
  RL --> V[Validate input<br/>Zod]
  V --> AU[authenticate<br/>JWT, load user,<br/>tenant, plan]
  AU --> TC[tenantContext<br/>which workspace?]
  TC --> RF[requireFeature<br/>is it in the plan?]
  RF --> C[Controller]
  C --> S[Service]
  S --> DB[(Scoped Prisma client<br/>adds tenantId)]
```

| Step | File | Job |
|---|---|---|
| Rate limit | `middlewares/rateLimiter.ts` | Stop abuse. Login has a stricter limit |
| Validate | `middlewares/validateRequest.ts` + `*.validation.ts` | Zod checks body, query and params. Bad input returns 400 |
| `authenticate` | `middlewares/authenticate.ts` | Check the JWT. Load user, tenant, plan and feature keys from the database in **one query**. Suspended tenant or user is blocked here |
| `authorize` | `middlewares/authorize.ts` | Check the role (Super Admin, Tenant Admin, Member) |
| `tenantContext` | `middlewares/tenantContext.ts` | Decide which workspace. Create `req.db`, the tenant-scoped database client |
| `requireFeature` | `middlewares/requireFeature.ts` | Return `403 FEATURE_NOT_IN_PLAN` if the plan does not have the feature |
| Controller | `*.controller.ts` | Read the request, call the service, send the response |
| Service | `*.service.ts` | Business rules and database calls. Never sees `req` or `res` |
| Error handler | `middlewares/globalErrorHandler.ts` | Every error leaves in the same shape |

### Response shapes

Success: `{ "success": true, "message": "...", "meta": { "page", "limit", "total" } | null, "result": ... }`

Error: `{ "success": false, "message": "...", "code": "FEATURE_NOT_IN_PLAN", "errorMessages": [{ "path": "...", "message": "..." }] }`

## Multi-tenancy: how data stays separate

We use **one database and one schema for all tenants**. Every tenant-owned table (`users`, `decisions`, `votes`) has a `tenantId` column.

The risk of this design is a developer forgetting `WHERE tenantId = ...` once. So we do not ask developers to remember it. The code in [`src/lib/tenantDb.ts`](src/lib/tenantDb.ts) wraps Prisma:

- Every **read, update and delete** on `User`, `Decision` and `Vote` gets `tenantId` added to the `where`.
- Every **create** gets `tenantId` written into the data.
- An operation the wrapper does not know **throws an error** instead of running unfiltered.
- Services receive only this scoped client (`req.db`), never the raw one.

Other rules:

- The tenant ID always comes from the **logged-in user's database row**. It is never read from the body or the URL.
- Another tenant's record returns **404, not 403**, so IDs reveal nothing.
- The JWT holds **only the user ID**. Role, tenant and status are read from the database on each request, so suspending a user or tenant works immediately.
- The Super Admin can look at one workspace with the header `X-Tenant-Id: <uuid>`, for **GET requests only**. Any write returns 403 `READ_ONLY_WORKSPACE`.

Longer reasoning: [ADR-0001](docs/adr/0001-tenant-isolation.md).

## Plans and feature gating

Plans and features are **rows in the database**, not code, so the Super Admin can change them at runtime.

| Feature key | What it unlocks | Free | Pro | Enterprise |
|---|---|:-:|:-:|:-:|
| *(core)* | Decisions: write, edit, list, status | yes | yes | yes |
| `voting` | Up/down votes on decisions | no | yes | yes |
| `insights` | Counts by status, decisions per month | no | yes | yes |
| `export` | Download decisions as CSV | no | no | yes |

How it works:

1. The Super Admin calls `PATCH /plans/:id/features/:key` with `{ "enabled": true }`.
2. That adds or removes one row in `plan_features`.
3. On the tenant's **next request**, `authenticate` loads the plan's feature keys and `requireFeature("voting")` allows or blocks the route. No restart, no re-login.
4. The frontend calls `GET /auth/me`, gets the same feature list, and hides or locks the screens. The UI is only for looks. **The API is the real guard.**

Longer reasoning: [ADR-0002](docs/adr/0002-feature-gating.md).

## Roles

| Role | `tenantId` | Can do |
|---|---|---|
| `SUPER_ADMIN` | none | Manage plans, features and tenants. Read any workspace (GET only) |
| `TENANT_ADMIN` | their tenant | Manage the team, change decision status, delete decisions, plus everything a Member can do |
| `MEMBER` | their tenant | Write decisions, edit their own decisions, vote, see insights (if the plan allows) |

Authentication is a JWT (HS256, 1 day by default) and passwords are hashed with bcrypt. Login returns the same error for an unknown email and a wrong password. Longer reasoning: [ADR-0003](docs/adr/0003-auth-and-roles.md).

## Database design

PostgreSQL, managed by Prisma ([prisma/schema.prisma](prisma/schema.prisma), migrations in `prisma/migrations`). More detail and the reasons for each choice: [docs/ERD.md](docs/ERD.md).

```mermaid
erDiagram
  PLAN ||--o{ PLAN_FEATURE : has
  FEATURE ||--o{ PLAN_FEATURE : "enabled in"
  PLAN ||--o{ TENANT : "subscribed by"
  TENANT ||--o{ USER : has
  TENANT ||--o{ DECISION : owns
  USER ||--o{ DECISION : authors
  DECISION ||--o{ VOTE : receives
  USER ||--o{ VOTE : casts
```

### Tables

| Table | Important columns | Tenant-owned |
|---|---|:-:|
| `plans` | `id`, `name` (unique), `priceCents` | no |
| `features` | `id`, `key` (unique, like `voting`), `name`, `description` | no |
| `plan_features` | `planId` + `featureId` (together the primary key) | no |
| `tenants` | `id`, `name`, `slug` (unique), `planId`, `isActive` | no |
| `users` | `id`, `tenantId` (empty only for Super Admin), `email` (unique), `passwordHash`, `role`, `isActive` | yes |
| `decisions` | `id`, `tenantId`, `authorId`, `title`, `context`, `outcome`, `status` | yes |
| `votes` | `id`, `tenantId`, `decisionId`, `userId`, `value` (`UP` or `DOWN`) | yes |

Enums: `Role` (`SUPER_ADMIN`, `TENANT_ADMIN`, `MEMBER`), `DecisionStatus` (`PROPOSED`, `ACCEPTED`, `REJECTED`, `SUPERSEDED`), `VoteValue` (`UP`, `DOWN`).

### Indexes

| Table | Index | Why |
|---|---|---|
| `users` | unique `(email)` | Login lookup. One person belongs to one tenant |
| `users` | `(tenantId)` | Team list |
| `decisions` | `(tenantId, status)` | List filtered by status, insights |
| `decisions` | `(tenantId, createdAt DESC)` | Default list order, monthly insights |
| `votes` | unique `(decisionId, userId)` | One vote per person per decision |
| `votes` | `(tenantId)` | Isolation filter |
| `tenants` | unique `(slug)`, `(planId)` | Lookup and plan joins |

`tenantId` is always the **first** column in a composite index because every tenant query filters by it first.

### Design choices

- `votes` also has `tenantId`, even though it could be reached through its decision. This lets the isolation layer filter every tenant table the same way, with no joins.
- `plan_features` is a join table, so switching a feature is one insert or delete, not a code change. Adding a feature is one row in `features`.
- Deleting a tenant cascades to its users, decisions and votes. A plan cannot be deleted while a tenant uses it.
- Decision status moves follow rules: `PROPOSED` to `ACCEPTED` or `REJECTED`, `ACCEPTED` to `SUPERSEDED`, `REJECTED` back to `PROPOSED`. The API enforces this.

## API documentation: Swagger and Postman

### Swagger (OpenAPI)

- Open **`/docs`**: https://decision-desk-backend.vercel.app/docs
- Every endpoint is listed with its inputs, examples and error codes.
- Click **Authorize** and paste a login token to call protected endpoints right from the page.
- The spec is written by hand in [`src/docs/openapi.ts`](src/docs/openapi.ts) and served at `/openapi.json`. The page is served by [`src/docs/docsRouter.ts`](src/docs/docsRouter.ts) (Swagger UI loaded from a CDN, so there is no extra dependency).

### Postman

The collection is the file [`postman/DecisionDesk.postman_collection.json`](postman/DecisionDesk.postman_collection.json): **46 requests and 50 test assertions**.

How to use it:

1. In Postman choose **Import** and select the file (or paste its raw GitHub URL).
2. Open the collection's **Variables** and set `baseUrl` to `https://decision-desk-backend.vercel.app/api/v1`. The default is `http://localhost:5000/api/v1`.
3. The demo emails and passwords are already filled in as collection variables.
4. Run the folders **in order** with the Collection Runner. Folder 1 logs in and stores tokens, and later folders use them.

| Folder | What it checks |
|---|---|
| 1 Auth | Login for each role, wrong password, `/auth/me` |
| 2 Platform (Super Admin) | Plans, features, create and update tenants |
| 3 Team (Tenant Admin) | Add and change users in one workspace |
| 4 Decisions | Create, edit, list, status changes, delete |
| 5 Voting | Vote on Pro and Enterprise |
| 6 Insights and export | Summary and CSV |
| 7 Gating checks | Free plan gets `403 FEATURE_NOT_IN_PLAN` |
| 8 Isolation checks | One tenant asking for another tenant's data gets 404 |
| 9 Cleanup | Deletes the decisions it created |

## API endpoints

Base path: `/api/v1`.

| Method and path | Who | Notes |
|---|---|---|
| `POST /auth/login` | public | Rate limited |
| `GET /auth/me` | any user | Profile, workspace, plan, feature keys |
| `GET /features` | Super Admin | Feature catalog |
| `GET, POST /plans` | Super Admin | |
| `PATCH /plans/:id` | Super Admin | Name, price |
| `PATCH /plans/:id/features/:key` | Super Admin | Body `{ "enabled": true }` |
| `GET, POST /tenants` | Super Admin | Create also makes the first admin |
| `GET, PATCH /tenants/:id` | Super Admin | Change plan, suspend |
| `GET, POST /users`, `PATCH /users/:id` | Tenant Admin | Own workspace only |
| `GET, POST /decisions`, `GET, PATCH /decisions/:id` | any tenant user | PATCH: author or admin |
| `PATCH /decisions/:id/status` | Tenant Admin | Allowed moves are enforced |
| `DELETE /decisions/:id` | Tenant Admin | |
| `GET /decisions/:id/votes`, `PUT, DELETE /decisions/:id/vote` | any tenant user | Needs `voting` |
| `GET /insights/summary` | any tenant user | Needs `insights` |
| `GET /export/decisions` | any tenant user | Needs `export`, returns CSV |

## Project structure

```
src/
  server.ts, app.ts          start the server, set up middleware, routes, error handler
  config/                    the only place that reads process.env
  docs/                      OpenAPI spec and Swagger UI route
  lib/                       prisma client, tenant-scoped client, tenant context query
  app/
    constants/features.ts    feature keys
    middlewares/             authenticate, authorize, tenantContext, requireFeature, guards, validateRequest
    modules/<name>/          <name>.validation, .service, .controller, .routes (same layout in every module)
    routes/index.ts          mounts every module under /api/v1
  errors/                    ApiError, Zod and Prisma error mappers
  shared/                    catchAsync, sendResponse, pagination, JWT, password helpers
prisma/                      schema, migrations, seed
tests/                       integration tests
docs/                        PRD, ERD, ADRs (decision records)
postman/                     Postman collection
api/index.ts                 Vercel entry point
```

Modules: `auth`, `feature`, `plan`, `tenant`, `user`, `decision`, `vote`, `insight`, `export`.

Layering rule: **routes → controllers → services → Prisma**. Controllers handle HTTP. Services hold the rules.

## Run it locally

You need Node 22 (20.19+ works) and PostgreSQL 14+.

```bash
npm install
cp .env.example .env        # fill DATABASE_URL, JWT_SECRET, SUPER_ADMIN_PASSWORD, DEMO_PASSWORD
npm run db:deploy           # create tables (apply migrations)
npm run db:seed             # plans, features, Super Admin, 3 demo tenants with data
npm run dev                 # http://localhost:5000  (docs at http://localhost:5000/docs)
```

If a password in `.env` contains `#`, wrap it in quotes. Otherwise everything after the `#` is treated as a comment.

Environment variables are explained in [.env.example](.env.example).

## Tests

```bash
npm test
```

Needs the seeded database. There are 22 tests:

- **Isolation:** one tenant cannot read, update, delete or vote on another tenant's data, and cannot see it in lists.
- **Gating and roles:** a Free plan gets 403, switching a feature changes the answer on the next request, a Member cannot change status, a suspended tenant is blocked, CSV export is safe against formula injection.
- **Docs:** the OpenAPI file and the Swagger page are served.

## Deploy (Vercel)

The API runs as one Vercel Function: `api/index.ts` exports the Express app and `vercel.json` sends every path to it.

1. **Database:** in the Vercel dashboard open *Storage*, create a **Neon** (PostgreSQL) database and connect it to this project. Vercel adds `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.
2. **Environment variables:**

| Name | Value |
|---|---|
| `JWT_SECRET` | 32+ random characters |
| `NODE_ENV` | `production` |
| `TRUST_PROXY` | `1` |
| `CORS_ORIGINS` | the frontend URL |
| `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`, `DEMO_PASSWORD` | used by the seed |
| `RUN_SEED` | `true` for the first deployment only |

3. Every build runs `scripts/vercel-build.sh`: generate the Prisma client, run `prisma migrate deploy` (over the unpooled connection), then the seed if `RUN_SEED=true`.
4. After the first good deployment set `RUN_SEED` back to `false`.

## Scaling notes

- Every tenant query starts with `tenantId` in a composite index, so reads stay fast as tenants grow.
- The per-request auth query is a primary-key lookup. If it shows up in profiles, cache the plan's feature list in memory for a few seconds and clear it when the Super Admin changes a plan.
- The API is stateless, so it scales sideways. Rate limits are per process today. Use a shared store (Redis) when running several instances.
- Next step for isolation: PostgreSQL Row Level Security as a second wall behind the scoped client.
- The monthly insights query is a small aggregate. At large volume, move it to a summary table updated on write.
