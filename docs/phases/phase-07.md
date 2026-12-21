# Phase 07 — Organization Administration

**Status:** `PLANNED`

## Scope & Deliverables
- **Backend (`organizations`, `analytics`, `notifications`, `audit`):**
  - Scoped KPI summary endpoint (`GET /api/v1/organizations/{orgId}/dashboard`) aggregating active tournaments, registrations, players, categories, courts, matches, and subscription usage directly from DB.
  - Org profile/branding/timezone/locale update endpoints, org activity feed from `audit_logs`, in-app notifications list/read-ack.
- **Frontend (`org/`):**
  - `/app/dashboard` matching [024-organization-dashboard.png](../../design/ui-reference-images/02-tournaments-players/024-organization-dashboard.png) (hero banner, KPI strip, ongoing tournaments, live matches widget, quick actions, subscription usage card, ECharts trend).
  - `/app/settings` (org profile, timezone, branding), `/app/notifications`, global `⌘K` search dialog wired to real APIs.
  - Explicitly hide or disable nav links for unbuilt phases until implemented, or build clean empty states.

## Verification & Exit Gate
- Scoped KPI accuracy tests (Org A sees zero Org B counts).
- Playwright visual & responsive verification of `/app/dashboard` vs `024-organization-dashboard.png` (`360`–`1920px`).
