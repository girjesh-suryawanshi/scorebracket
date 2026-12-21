# Phase 09 — Player and Registration Management

**Status:** `PLANNED`

## Scope & Deliverables
- **Flyway Schema:** `players`, `player_profiles`, `teams`, `team_members`, `registrations`, `registration_participants`, `eligibility_records`, `waitlist_entries`, `consent_records`, `check_in_records`.
- **Backend (`players`, `teams`, `registrations`):**
  - Player directory CRUD, duplicate player detection, POI/CSV bulk import with two-step dry-run validation preview and row-level error report.
  - Singles & Doubles/Mixed registration endpoints (partner selection/invitation/confirmation), transactional capacity reservation (`reservation_expires_at` for paid entries), duplicate active category-entry prevention, FIFO waitlist & auto/manual promotion, eligibility review, minor guardian consent enforcement, withdrawal.
  - Players register without needing any SaaS subscription.
- **Frontend (`players/`, `registrations/`):**
  - `/app/players` ([026-player-management-dashboard.png](../../design/ui-reference-images/02-tournaments-players/026-player-management-dashboard.png)), `/app/players/:playerId` ([022](../../design/ui-reference-images/02-tournaments-players/022-player-management-profile-panel.png)), `/app/tournaments/:id/registrations` ([013](../../design/ui-reference-images/02-tournaments-players/013-player-management-detail.png)), bulk import wizard modal.

## Verification & Exit Gate
- Concurrent registration capacity tests (10 parallel requests for 1 remaining spot -> 1 confirmed/reserved, 9 waitlisted/rejected).
- Bulk import formula/XSS/invalid-row tests; doubles partner confirmation & minor consent E2E tests.
