# Phase 06 — Subscription and Entitlement Foundation

**Status:** `PLANNED` (**Commercial Blocker:** Requires ADR-008 plan/trial/pricing sign-off before gate)

## Scope & Deliverables
- **Flyway Schema:** `subscription_plans`, `plan_entitlements`, `subscriptions`, `subscription_usage`, `subscription_invoices`.
- **Backend (`subscriptions`, `entitlements`):**
  - DB-driven plan catalog & entitlement evaluator (`max_active_tournaments`, `max_players_per_tournament`, `max_storage_bytes`, `auto_scheduling_enabled`, `custom_certificates_enabled`).
  - Transactional usage tracking, trial activation (only if policy approved), upgrade/downgrade, cancellation, expiry & grace-period scheduled job.
- **Frontend (`org/` billing):** `/app/billing/plans`, `/app/billing/subscription` (usage meters, comparison, upgrade/downgrade), `/app/billing/invoices`.

## Verification & Exit Gate
- Concurrent quota enforcement tests (e.g., creating tournaments past plan limit fails cleanly with RFC 9457 `403`/`409`).
- Expiry & grace state transition tests pass; zero hardcoded prices in frontend or backend.
