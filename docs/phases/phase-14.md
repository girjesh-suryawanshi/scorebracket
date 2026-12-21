# Phase 14 — Web Live Scoring and Realtime

**Status:** `PLANNED`

## Scope & Deliverables
- **Flyway Schema:** `scoring_sessions`, `scoring_events`, `match_games`, `outbox_events` (scoring relay).
- **Backend (`scoring`, `results`):**
  - Authoritative `MatchStateMachine` implementing `badminton_bwf_3x21_v1` (21-pt rally scoring, 2-pt lead after 20-all, cap 30, best of 3 games, singles/doubles service side rotation, intervals at 11 & game breaks).
  - Session lock acquisition/handoff; command endpoint validating `(matchId, scoringSessionId, clientEventId, expectedVersion)`: duplicate `clientEventId` returns idempotent cached result before version check; stale `expectedVersion` returns `409`; valid command updates `match_games`, appends immutable `scoring_events`, writes `outbox_events`, and auto-completes/progresses match.
  - Outbox publisher -> Redis Pub/Sub -> STOMP (`/topic/org/{orgId}/matches/{matchId}/scoring`, `/courts/{courtId}/display`) and public SSE (`/api/v1/public/tournaments/{slug}/live-stream`) with monotonic `sequence`.
- **Frontend (`scoring/`):**
  - `/app/scoring` ([011](../../design/ui-reference-images/05-match-operations-scoring/011-live-scoring-dashboard.png)), `/app/scoring/:matchId` ([031](../../design/ui-reference-images/05-match-operations-scoring/031-singles-scoring.png) & [043](../../design/ui-reference-images/05-match-operations-scoring/043-doubles-scoring.png)), mobile `/umpire/matches/:matchId` ([036](../../design/ui-reference-images/05-match-operations-scoring/036-live-scoring-controls.png)), `/court-display/:courtId`.
  - Explicit connection badge (`CONNECTED`/`RECONNECTING`/`DISCONNECTED`), snapshot recovery on sequence gap, touch-friendly controls on `360px`/`390px` mobile.

## Verification & Exit Gate
- Domain unit tests covering 20–20 deuce, 29–29->30 cap, doubles server rotation, undo, retirement, and invalid command rejection.
- Concurrency/idempotency tests (duplicate `clientEventId`, two umpires racing on same match).
- Playwright full 2-game/3-game match scoring E2E verifying live STOMP + SSE updates and automatic bracket progression.
