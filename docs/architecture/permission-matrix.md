# TournamentOS — Role & Permission Matrix

**Authorization Principle:** Deny by default on the server. Every endpoint evaluates **(1) Authenticated Session**, **(2) Active Tenant Membership (`organization_id`)** (except public & platform-admin endpoints), **(3) Role/Permission Grant** (`org` scope or `tournament_staff` scope), and **(4) Resource Ownership**. Frontend route guards exist only for UX.

## 1. Role Definitions

| Role Code | Scope | Description |
|---|---|---|
| `PLATFORM_SUPER_ADMIN` | Platform | Platform-wide SaaS operations, org lifecycle, plans, audited support access |
| `ORG_OWNER` | Organization | Full control over organization billing, subscriptions, branding, members, and all tournaments |
| `ORG_ADMIN` | Organization | Delegated organization administration (all operational modules; no destructive org deletion/owner transfer) |
| `TOURNAMENT_DIRECTOR` | Tournament | Full lifecycle management of assigned tournaments (categories, draws, scheduling, results, certificates) |
| `REGISTRATION_MANAGER` | Tournament | Player directory, entry review, eligibility, waitlists, check-in |
| `FINANCE_MANAGER` | Org / Tournament | Entry fee config, transactions, refunds, financial exports & reconciliation |
| `UMPIRE` | Tournament / Match | Access assigned matches; start, score, undo/correct, pause/resume, submit match completion |
| `PLAYER` | Self / Public | Manage own profile, entries, partner invites, schedule view, and own certificates |
| `SPECTATOR` | Public | Read-only access to published tournament pages, brackets, schedules, live SSE scores, and QR cert verify |

## 2. Granular Permission Matrix

Legend: `Y` = Allowed, `T` = Allowed only for assigned Tournament/Match, `S` = Own resources only, `-` = Denied.

| Module / Operation | Super Admin | Org Owner | Org Admin | Tourn. Director | Reg. Manager | Finance Manager | Umpire | Player | Spectator |
|---|---|---|---|---|---|---|---|---|---|
| `platform.*` (orgs, plans, health, support) | `Y` (audited) | `-` | `-` | `-` | `-` | `-` | `-` | `-` | `-` |
| `org.billing` / `subscription.manage` | `Y` (support) | `Y` | `-` | `-` | `-` | `-` | `-` | `-` | `-` |
| `org.members.manage` / `org.settings` | `-` | `Y` | `Y` | `-` | `-` | `-` | `-` | `-` | `-` |
| `tournament.create` / `tournament.delete` | `-` | `Y` | `Y` | `-` | `-` | `-` | `-` | `-` | `-` |
| `tournament.manage` / `publish` / `staff` | `-` | `Y` | `Y` | `T` | `-` | `-` | `-` | `-` | `-` |
| `category.manage` | `-` | `Y` | `Y` | `T` | `-` | `-` | `-` | `-` | `-` |
| `player.manage` / `import` | `-` | `Y` | `Y` | `T` | `T` | `-` | `-` | `S` (profile) | `-` |
| `registration.review` / `checkin` | `-` | `Y` | `Y` | `T` | `T` | `-` | `-` | `S` (submit/withdraw) | `-` |
| `draw.generate` / `draw.publish` | `-` | `Y` | `Y` | `T` | `-` | `-` | `-` | `-` | `Y` (published read) |
| `venue.manage` / `schedule.manage` | `-` | `Y` | `Y` | `T` | `-` | `-` | `-` | `Y` (published read) | `Y` (published read) |
| `match.ops` (call, walkover, retire, DQ) | `-` | `Y` | `Y` | `T` | `-` | `-` | `T` (call/retire) | `-` | `-` |
| `scoring.command` (point, undo, complete) | `-` | `Y` | `Y` | `T` | `-` | `-` | `T` (assigned) | `-` | `-` |
| `results.finalize` / `certificates.issue` | `-` | `Y` | `Y` | `T` | `-` | `-` | `-` | `S` (download own) | `Y` (verify QR) |
| `payments.view` / `refunds` / `reconcile` | `-` | `Y` | `Y` | `T` (view) | `-` | `Y` / `T` | `-` | `S` (pay/receipt) | `-` |
| `analytics.view` / `reports.export` | `Y` (platform) | `Y` | `Y` | `T` | `T` (reg) | `Y` (fin) | `-` | `-` | `-` |

## 3. Anti-Leakage Rules
- Cross-tenant resource IDs (UUIDs from Org B requested while active in Org A) return `404 Not Found` or `403 Forbidden` uniformly without leaking entity existence or metadata.
- Unauthenticated `/api/v1/public/**` endpoints return `404` for `DRAFT`, `ARCHIVED`, or `PRIVATE` tournaments and mask player phone, email, DOB, and guardian details.
