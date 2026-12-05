# ADR-0003: JWT authentication with role and status read from the database

Status: accepted

## Decision

- Login returns a signed JWT (HS256, algorithm pinned on verify) that holds only the user ID.
- On every request the `auth` middleware loads the user from the database. Role, `isActive` and tenant status are therefore never stale: a demoted, deactivated or suspended account loses access on the next request, not when the token expires.
- Passwords use bcrypt. Login errors are identical for "no such email" and "wrong password".
- The frontend keeps the token in `localStorage` and sends it as `Authorization: Bearer`. This is simple for a separately hosted frontend and API. The trade-off is exposure to XSS, so the app renders no raw HTML and sets a strict CORS allow-list. An httpOnly cookie would need a shared parent domain or `SameSite=None`.
- Tenant roles cannot be created without a tenant, and the Super Admin can only be created by the seed script.

## Consequences

One small indexed query per request buys instant revocation. Refresh tokens are not implemented, so the token lifetime is short (default 1 day).
