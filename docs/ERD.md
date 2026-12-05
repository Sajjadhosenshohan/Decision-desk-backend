# Database design (PostgreSQL via Prisma)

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

  PLAN { uuid id PK  string name UK  int priceCents }
  FEATURE { uuid id PK  string key UK  string name  string description }
  PLAN_FEATURE { uuid planId PK,FK  uuid featureId PK,FK }
  TENANT { uuid id PK  string name  string slug UK  uuid planId FK  bool isActive }
  USER { uuid id PK  uuid tenantId FK "null for Super Admin"  string email UK  string passwordHash  enum role  bool isActive }
  DECISION { uuid id PK  uuid tenantId FK  uuid authorId FK  string title  text context  text outcome  enum status }
  VOTE { uuid id PK  uuid tenantId FK  uuid decisionId FK  uuid userId FK  enum value }
```

## Choices

- **Shared database, shared schema.** Every tenant-owned table has a `tenantId` column. See [ADR-0001](adr/0001-tenant-isolation.md).
- **`votes` also carries `tenantId`**, although it can be reached through its decision. This lets the isolation layer filter every tenant-owned table the same way, with no joins.
- **`plan_features` is a join table**, so toggling a feature is one insert or delete, not a schema change. Adding a feature is one row in `features`.
- **Email is unique across the platform.** A person belongs to one tenant, so login needs only email and password.
- **Super Admin has `tenantId = NULL`.** A check in the service layer keeps tenant roles from being created without a tenant.

## Indexes

| Table | Index | Serves |
|---|---|---|
| `users` | unique `(email)` | login |
| `users` | `(tenantId)` | team list |
| `decisions` | `(tenantId, status)` | list filtered by status, insights |
| `decisions` | `(tenantId, createdAt DESC)` | default list order, monthly insights |
| `votes` | unique `(decisionId, userId)` | one vote per person, upsert |
| `votes` | `(tenantId)` | isolation filter |
| `tenants` | unique `(slug)` | readable tenant lookup |

`tenantId` leads every composite index because every tenant query filters on it first.
