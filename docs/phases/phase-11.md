# Phase 11 — Draws and Competition Engine

**Status:** `PLANNED`

## Scope & Deliverables
- **Flyway Schema:** `competition_stages`, `competition_groups`, `group_memberships`, `seedings`, `draws`, `draw_versions`, `matches`, `match_participants`, `match_dependencies`.
- **Backend (`seeding`, `draws`):**
  - `DrawStrategy` implementations: `KNOCKOUT` (power-of-2 bracket, seeded placement, byes opposite top seeds), `ROUND_ROBIN` (circle method supporting odd counts), `GROUPS`, and `GROUP_TO_KNOCKOUT`.
  - Persist `algorithm_version`, `inputs_hash`, and `random_seed` in `draw_versions` for exact reproducibility.
  - Draw validation, manual slot swap before publication, versioned publication, block silent regeneration once matches start, and idempotent exactly-once winner progression along `match_dependencies`.
- **Frontend (`draws/`):**
  - `/app/tournaments/:id/draws` ([033-knockout-bracket-editor.png](../../design/ui-reference-images/03-draws/033-knockout-bracket-editor.png), [018-knockout-draw.png](../../design/ui-reference-images/03-draws/018-knockout-draw.png), [042](../../design/ui-reference-images/03-draws/042-draws-fixtures-overview.png)) with Draw View (custom interactive SVG bracket + round pills), Group Stage, Fixtures List, and Seeding tabs, plus print/export.

## Verification & Exit Gate
- Property & edge-case tests: odd counts (`3, 5, 7, 13, 19, 32`), zero duplicate placements, top-seed bye protection, reproducible draws from same `random_seed`, and exactly-once bye/winner progression.
- Playwright SVG bracket rendering & responsive scroll/zoom checks across desktop and mobile.
