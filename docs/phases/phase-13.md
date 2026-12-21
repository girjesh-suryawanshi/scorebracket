# Phase 13 — Match Operations and Command Center

**Status:** `PLANNED`

## Scope & Deliverables
- **Backend (`match_operations`, `audit`):**
  - Command center API: today's queue, court occupancy state, player check-in verification, call-to-court, umpire assignment/reassignment, delay/court-change operations.
  - Exceptional outcomes (`WALKOVER`, `RETIREMENT`, `DISQUALIFICATION`, `ABANDONMENT`) enforcing valid state transitions and triggering bracket progression + audit logs.
  - Real-time operation updates via STOMP `/topic/org/{orgId}/tournaments/{tournamentId}/operations`.
- **Frontend (`operations/`):**
  - `/app/tournaments/:id/operations` ([017-match-operations-command-center.png](../../design/ui-reference-images/05-match-operations-scoring/017-match-operations-command-center.png)) & `/operations/matches` ([025-match-operations-list.png](../../design/ui-reference-images/05-match-operations-scoring/025-match-operations-list.png)).

## Verification & Exit Gate
- Illegal state transition tests (e.g., calling an already completed match or assigning an occupied court) rejected; court occupancy and audit trail verified.
- Playwright command center actions + realtime update checks.
