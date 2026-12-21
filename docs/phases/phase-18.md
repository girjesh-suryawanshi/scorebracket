# Phase 18 — Platform Super Administration

**Status:** `PLANNED`

## Scope & Deliverables
- **Backend (`platform_admin`, `audit`):**
  - Isolated `/api/v1/admin/**` controller tree guarded strictly by `PLATFORM_SUPER_ADMIN` role + dedicated audit interceptor.
  - Platform overview metrics, organization inspect/suspend/reactivate (documented reason required), subscription plan & entitlement editor (versioned/non-corrupting for active subscriber terms), platform transaction viewer, failed jobs/outbox inspector, Actuator health/metrics proxy, and audited read-only support access.
- **Frontend (`platform-admin/`):**
  - `/admin`, `/admin/organizations`, `/admin/organizations/:id`, `/admin/plans`, `/admin/transactions`, `/admin/audit`, `/admin/health`.

## Verification & Exit Gate
- Security suite confirming `ORG_OWNER` / `ORG_ADMIN` / `PLAYER` receive `403` on every `/api/v1/admin/**` route.
- Plan-edit non-corruption test (existing active subscriptions keep contracted entitlements/price until renewal/upgrade).
- Support access & suspension audit log verification.
