# ADR-0002: Feature gating from plan data, checked on every request

Status: accepted

## Context

The Super Admin must switch modules on and off per plan, and the change must control both API access and what the UI shows.

## Decision

- Features and plan membership are rows (`features`, `plan_features`), not code constants. Feature **keys** are constants (`src/app/constants/features.ts`) so routes can name them safely.
- The `auth` middleware loads the user, the tenant, the plan and the plan's feature keys in **one query**. The result is placed on `req.tenant.features`.
- `requireFeature("voting")` is a route-level middleware that returns `403 FEATURE_NOT_IN_PLAN` when the key is missing.
- `GET /auth/me` returns the same feature list. The UI hides navigation and panels from that list. The UI is a convenience, the API check is the control.
- Nothing is cached in the token. Plan changes therefore apply on the next request, with no re-login.

## Consequences

- One extra join per request. It is a primary-key lookup on small tables. If it ever matters, add a short in-memory cache keyed by `planId` and clear it when a plan changes.
- The core `decisions` feature is not gateable, so a tenant can never lose access to its own data.
