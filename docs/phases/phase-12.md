# Phase 12 — Venues, Courts and Scheduling

**Status:** `PLANNED`

## Scope & Deliverables
- **Flyway Schema:** `venues`, `courts`, `court_availability`, `court_blocks`, `match_schedules` (with PostgreSQL `EXCLUDE USING gist` overlap constraint), `umpire_assignments`.
- **Backend (`venues`, `courts`, `scheduling`):**
  - Venue & court CRUD, daily availability windows, maintenance/break court blocks.
  - Deterministic constraint-based scheduler (and optional Timefold integration if justified by complexity): enforces hard constraints (no court overlap, no player/doubles/mixed-doubles overlap, bracket dependency order + rest gap, venue hours) and optimizes soft constraints (rest buffers, round order, umpire availability).
  - Manual drag/drop rescheduling validated transactionally on backend; conflict detector prevents publishing schedules with hard conflicts; versioned schedule publication & notifications.
- **Frontend (`scheduling/`):**
  - `/app/venues` ([008-venues-courts-dashboard.png](../../design/ui-reference-images/04-scheduling/008-venues-courts-dashboard.png)), `/app/venues/:venueId` ([029](../../design/ui-reference-images/04-scheduling/029-venue-management.png)).
  - `/app/tournaments/:id/scheduling` combining Overview ([028](../../design/ui-reference-images/04-scheduling/028-court-scheduling-board.png)), Court Timeline ([001](../../design/ui-reference-images/04-scheduling/001-scheduling-dashboard.png)), Day Calendar ([019](../../design/ui-reference-images/04-scheduling/019-court-scheduling-calendar.png)), Conflicts, and Settings tabs.

## Verification & Exit Gate
- Concurrent double-booking & multi-category player overlap integration tests fail cleanly with RFC 9457 `409 Conflict`.
- Auto-scheduler zero-hard-conflict verification across multi-category singles+doubles fixture dataset; Playwright drag/drop schedule validation.
