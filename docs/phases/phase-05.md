# Phase 05 — Multi-Tenancy, Users and Permissions

**Status:** `PLANNED`

## Scope & Deliverables
- **Flyway Schema:** `invitations`, `tournament_staff`, plus PostgreSQL RLS policies (`tenant_id` session context via `SET LOCAL app.current_org_id`) using non-bypass role.
- **Backend (`memberships`, `permissions`):**
  - Multi-organization listing & active organization switching (`POST /api/v1/organizations/switch` updates server session & returns scoped permissions).
  - Expiring invitations (`POST .../invitations`, accept/decline), member role updates, member removal (protecting last `ORG_OWNER`).
  - Central `@PreAuthorize` / `PermissionEvaluator` enforcing org + tournament scopes across REST, file downloads, and Redis cache keys (`org:{orgId}:...`).
- **Frontend (`org/`):** `/app/organizations` switcher/list, `/app/team` (members, roles, invitations), header Org Switcher integration, permission-aware nav directives.

## Verification & Exit Gate
- Automated cross-tenant negative test suite proving Org A user receives `403`/`404` on Org B API resources, S3 file assets, and cache keys (with PostgreSQL RLS active).
- Invitation expiry, single-use acceptance, and last-owner protection tests pass.
