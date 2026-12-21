# Phase 08 — Tournament Management

**Status:** `PLANNED`

## Scope & Deliverables
- **Flyway Schema:** `sports`, `sport_rule_sets` (seeded with Badminton `badminton_bwf_3x21_v1`), `tournaments`, `tournament_categories`, `category_rule_sets`, `tournament_status_history`.
- **Backend (`sports`, `tournaments`, `categories`):**
  - Tournament CRUD, 7-step draft save/resume, unique public slug validation, banner/logo upload, tournament duplication (copies structure/categories/rules ONLY — excludes players, registrations, payments, draws, matches).
  - Lifecycle transition endpoint (`DRAFT` -> `PUBLISHED` -> `REGISTRATION_OPEN` -> `REGISTRATION_CLOSED` -> ... -> `ARCHIVED`/`CANCELLED`) with completeness validator before publish.
  - Category CRUD (`MS`, `WS`, `MD`, `WD`, `XD`, age groups, max entries, entry fee in minor units, rule snapshot).
  - Tournament staff assignment (`TOURNAMENT_DIRECTOR`, `REGISTRATION_MANAGER`, `FINANCE_MANAGER`, `UMPIRE`).
- **Frontend (`tournaments/`):**
  - `/app/tournaments` list, `/app/tournaments/new` 7-step wizard ([035-tournament-creation-wizard.png](../../design/ui-reference-images/02-tournaments-players/035-tournament-creation-wizard.png)) with live preview card, `/app/tournaments/:id/overview` ([041-tournament-overview.png](../../design/ui-reference-images/02-tournaments-players/041-tournament-overview.png)), `/categories` ([009-competition-categories.png](../../design/ui-reference-images/02-tournaments-players/009-competition-categories.png)), `/staff`, `/rules`, `/settings`.

## Verification & Exit Gate
- Lifecycle & publish validation integration tests; duplication isolation test (no leaked players/payments).
- Playwright E2E creating a tournament through all 7 wizard steps + visual comparison against `035`, `041`, `009`.
