# Badminton & Competition Business Rules

## 1. Sport & Rule Abstractions
All competition logic lives behind sport-extensible backend interfaces (`com.tournamentos.sports`):
- `SportDefinition` (`BADMINTON` implemented in v1)
- `ScoringRuleSet` (versioned JSON + typed config; immutable snapshot copied to `category_rule_sets` before first match starts)
- `ParticipantType` (`SINGLES`, `DOUBLES`, `MIXED_DOUBLES`)
- `CompetitionFormat` (`KNOCKOUT`, `ROUND_ROBIN`, `GROUPS`, `GROUP_TO_KNOCKOUT`)
- `DrawStrategy`, `RankingStrategy`, `TieBreakStrategy`, `SchedulingConstraint`, `MatchStateMachine`

## 2. Supported Badminton Scoring Rules (`badminton_bwf_3x21_v1` default)
- **Match Format:** Best of 3 games (first side to win 2 games wins the match; Game 3 is not played if 2–0).
- **Game Scoring:** Rally point scoring to **21** points.
- **Deuce / Cap:** At `20–20`, a **2-point margin** is required to win (`22–20`, `23–21`, ...), capped at **30** (`30–29` wins).
- **Intervals & End Changes:**
  - Mid-game interval at leading score **11** (max 60s).
  - Interval between games (max 120s).
  - Change ends after Game 1, after Game 2 (if Game 3 is played), and in Game 3 when leading score reaches **11**.
- **Service & Court Position (Deterministic):**
  - Scoring side wins the rally, gains +1 point, and holds service.
  - Singles: Server serves from right service court when server's score is even, left when odd.
  - Doubles: Team serving starts from right on even score, left on odd; partners only swap service courts when their own team wins a point while serving (single server per turn in rally scoring).
- **Overrides & Audit:** Undo pops/compensates the last point; corrections record explicit compensating `scoring_events` (never delete history). UI mockup contradictions (e.g., `21–18` shown as still in Game 1) are rejected by `MatchStateMachine`.

## 3. Tournament & Registration Lifecycle
- **Tournament Statuses:** `DRAFT` -> `PUBLISHED` -> `REGISTRATION_OPEN` -> `REGISTRATION_CLOSED` -> `DRAWS_GENERATED` -> `SCHEDULED` -> `IN_PROGRESS` -> `COMPLETED` -> `ARCHIVED` (plus `CANCELLED` from non-completed states). Audited in `tournament_status_history`.
- **Registration Independence:** Public/player registration requires **no SaaS subscription** from the player.
- **Status Separation:** `registration_status` (`DRAFT`/`PENDING_PARTNER`/`WAITLISTED`/`CONFIRMED`/`WITHDRAWN`/`REJECTED`), `eligibility_status` (`PENDING`/`VERIFIED`/`REJECTED`), and `payment_status` (`FREE`/`PENDING`/`PAID`/`FAILED`/`REFUNDED`) are tracked independently.
- **Concurrency & Capacity:** Confirming or reserving a slot locks the category row (`SELECT ... FOR UPDATE` or atomic capacity check) and prevents duplicate active entries per `(category_id, player_id)`. Paid entries create time-bounded `reservation_expires_at` holds; expiry or withdrawal triggers FIFO waitlist promotion (`waitlist_entries`).

## 4. Draws, Seeding & Progression
- **Knockout:** Bracket size = next power of 2 (`2, 4, 8, 16, 32, 64, 128`). Standard seeded placement (`1` top, `2` bottom, `3/4` opposing halves, etc.). Byes placed opposite top seeds first; bye-receiving matches auto-advance exactly once during draw validation/activation.
- **Round Robin & Groups:** Circle method pairing supports odd participant counts (virtual bye); balanced snake-seeding across groups. Configurable tie-breaks: Match Wins -> Head-to-Head (for 2-way tie) -> Game Difference -> Point Difference -> Seed/Draw Order.
- **Reproducibility & Immutability:** Every `draw_versions` record stores `algorithm_version`, `inputs_hash`, and `random_seed`. Once any match in a draw starts (`IN_PROGRESS`/`COMPLETED`), silent regeneration is blocked; downstream bracket/result edits require explicit audited override.

## 5. Scheduling & Match Operations
- **Hard Constraints (Must Never Be Violated on Publish):**
  1. Single court cannot host overlapping `match_schedules` or `court_blocks` (enforced by PostgreSQL `btree_gist` exclusion constraint).
  2. No player (including across singles, doubles, and mixed doubles categories) may be scheduled in overlapping time windows.
  3. Downstream knockout match cannot start before prerequisite `match_dependencies` finish + configured rest buffer.
  4. Schedule must fall within `court_availability` operating hours.
- **Soft Constraints:** Minimum rest gap between player's consecutive matches, umpire availability, travel buffer between multi-venue courts, category round ordering.
- **Match Lifecycle:** `PENDING` -> `SCHEDULED` -> `CHECKED_IN` -> `CALLED` -> `IN_PROGRESS` <-> `PAUSED` -> `COMPLETED` / `WALKOVER` / `RETIRED` / `DISQUALIFIED` / `ABANDONED`.
