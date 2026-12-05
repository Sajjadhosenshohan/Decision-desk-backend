# DecisionDesk: Product Requirements

## Problem

Teams make decisions in chat and meetings, then forget why. Six months later nobody can say who decided, what the options were, or whether it was ever reversed. DecisionDesk is a shared log of decisions with a clear status and an owner.

## Users and roles

| Role | Scope | Can do |
|---|---|---|
| Super Admin | Whole platform | Manage plans, toggle features per plan, create and suspend tenants, change a tenant's plan. Can open any tenant **read-only** by sending `X-Tenant-Id`. |
| Tenant Admin | One tenant | Everything a member can, plus manage team members and change a decision's status. |
| Member | One tenant | Create decisions, edit own decisions, vote (if the plan has Voting). |

## Features and plans

A **feature** is a switchable module. A **plan** owns a set of features. A **tenant** has exactly one plan.

| Feature key | What it does | Free | Pro | Enterprise |
|---|---|:-:|:-:|:-:|
| `decisions` | Create, list, edit decisions (always on, not gateable) | yes | yes | yes |
| `voting` | Members vote up or down on a decision | no | yes | yes |
| `insights` | Counts by status and decisions per month | no | yes | yes |
| `export` | Download decisions as CSV | no | no | yes |

The Super Admin can change which features each plan has. The change applies on the next request, in both the API and the UI.

## Decision lifecycle

`PROPOSED` -> `ACCEPTED` or `REJECTED`. An accepted decision can later become `SUPERSEDED`. Only a Tenant Admin changes status.

## Acceptance criteria

1. A user of tenant A can never read, change or delete a record of tenant B. Guessing an ID returns 404.
2. A tenant on a plan without a feature gets 403 `FEATURE_NOT_IN_PLAN` from that feature's API, and the UI hides the feature.
3. Turning a feature on or off for a plan takes effect without a deploy and without users logging in again.
4. A suspended tenant cannot log in or call the API.
5. Every list endpoint is paginated.
6. Errors always use one response shape.

## Out of scope

Comments, file attachments, email notifications, SSO, billing and payment. They add length without showing anything new about tenancy.
