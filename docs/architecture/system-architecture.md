# TournamentOS — System Architecture & Module Boundaries

**Architecture Style:** API-First Domain-Driven Modular Monolith (`Spring Modulith` + `Angular` SSR/SPA)  
**Target Environment:** Web SaaS (Desktop, Tablet, Mobile Web, Court TV Display, PWA); API-ready for future mobile clients.

## 1. High-Level Topology

```mermaid
flowchart LR
    Browser["Angular Web App / PWA / Court Display"] -->|HTTPS / REST / SSE / STOMP| Nginx["Nginx Reverse Proxy"]
    Nginx -->|Public SSR / Static| WebSSR["Angular SSR Node Server"]
    Nginx -->|/api/v1 & /ws| Backend["Spring Boot 3 / Java 21 Modular Monolith"]
    Backend -->|Transactional JDBC + RLS| PG[("PostgreSQL 16 (Authoritative)")]
    Backend -->|Cache, Rate Limit, Pub/Sub| Redis[("Redis 7 (Ephemeral)")]
    Backend -->|Assets, Certificates, Reports| S3[("S3 / MinIO Object Storage")]
    Backend -->|Webhooks & Orders| Razorpay["Razorpay Gateway"]
    Backend -->|Transactional Email| SMTP["SMTP / Email Provider"]
```

## 2. Backend Module Inventory (29 Spring Modulith Modules)
Package root: `com.tournamentos.<module>`

| Layer / Domain | Module | Owns | Allowed Outbound Dependencies |
|---|---|---|---|
| **Platform Core** | `shared` | Base UUID/timestamp types, RFC 9457 errors, pagination, `TenantContext`, outbox contract | None (open kernel) |
| **Access & Tenancy** | `identity` | Users, password hashes, sessions, verification/reset tokens, login rate limits | `shared`, `audit`, `notifications` (events) |
| | `organizations` | Organizations, branding, org settings, timezone | `shared`, `audit` |
| | `memberships` | `organization_memberships`, invitations, org switching | `shared`, `identity`, `organizations`, `permissions`, `audit` |
| | `permissions` | Roles, permissions, role_permissions, tenant/tournament policy evaluator | `shared` |
| | `audit` | Immutable `audit_logs`, correlation IDs, actor/IP metadata | `shared` |
| **SaaS Commercial** | `subscriptions` | Plans, subscriptions, usage counters, invoices, lifecycle | `shared`, `organizations`, `entitlements`, `payments`, `audit` |
| | `entitlements` | Feature flags & quota enforcement (`canCreateTournament`, `maxPlayers`, etc.) | `shared`, `subscriptions` |
| **Sport & Setup** | `sports` | `SportDefinition`, `ScoringRuleSet`, `CompetitionFormat` SPI & Badminton v1 rules | `shared` |
| | `tournaments` | Tournaments, status history, lifecycle state machine, staff assignments, slug lookup | `shared`, `organizations`, `sports`, `entitlements`, `audit` |
| | `categories` | `tournament_categories`, `category_rule_sets`, fees, capacity | `shared`, `tournaments`, `sports` |
| **Participants** | `players` | `players`, `player_profiles`, directory search, duplicate detection | `shared`, `organizations`, `audit` |
| | `teams` | `teams`, `team_members` (doubles/mixed pairs) | `shared`, `organizations`, `players` |
| | `registrations` | Entries, partner invites, eligibility, consent, waitlists, capacity reservations, check-in | `shared`, `tournaments`, `categories`, `players`, `teams`, `audit` |
| **Competition** | `seeding` | Seed assignments & validation | `shared`, `categories`, `registrations` |
| | `draws` | `DrawStrategy` SPI, knockout/RR/groups, stages, draw versions, match graph & dependencies | `shared`, `tournaments`, `categories`, `seeding`, `registrations`, `audit` |
| **Facilities & Time** | `venues` | Venues, locations, operating hours | `shared`, `organizations`, `tournaments` |
| | `courts` | Courts, availability, blocks/maintenance | `shared`, `venues` |
| | `scheduling` | `SchedulingConstraint` engine, auto/manual slot assignment, conflict checks, umpire assignments | `shared`, `tournaments`, `draws`, `courts`, `registrations`, `audit` |
| **Live Match & Scoring** | `match_operations` | Command center queue, match readiness, call-to-court, walkover/retirement/DQ/abandonment | `shared`, `tournaments`, `draws`, `scheduling`, `courts`, `audit` |
| | `scoring` | `MatchStateMachine`, `scoring_sessions`, immutable `scoring_events`, `match_games`, outbox events | `shared`, `sports`, `match_operations`, `draws`, `audit` |
| | `results` | `match_results`, category finalization, downstream edit protection | `shared`, `tournaments`, `categories`, `draws`, `scoring`, `audit` |
| | `standings` | `RankingStrategy`, `TieBreakStrategy`, group/category standings & podium ranks | `shared`, `draws`, `results`, `sports` |
| | `certificates` | Templates, PDFBox/ZXing generation, QR verification, revocation/reissue | `shared`, `tournaments`, `results`, `players`, `audit` |
| **Finance & Comms** | `payments` | `PaymentGatewayProvider` (Razorpay), orders, raw webhooks, refunds, `financial_ledger_entries` | `shared`, `organizations`, `registrations`, `subscriptions`, `audit` |
| | `notifications` | Notification templates, inbox notifications, SMTP/SMS outbox dispatchers, retries | `shared`, `organizations` |
| **Insights & Portal** | `analytics` | Scoped KPI queries, match/court/financial aggregations | `shared`, `tournaments`, `registrations`, `draws`, `scoring`, `payments` (read views) |
| | `reporting` | Async `report_jobs`, PDF/Excel/CSV safe exports, signed file access | `shared`, `analytics`, `payments`, `audit` |
| | `public_portal` | Unauthenticated published tournament projection, SEO sitemap, contact form, cert verify | `shared`, `tournaments`, `categories`, `draws`, `scheduling`, `results`, `certificates` |
| | `platform_admin` | Super-admin org management, plan CRUD, system health, audited support impersonation/view | `shared`, `organizations`, `subscriptions`, `payments`, `audit` |

### ArchUnit Enforcement Rules
1. Zero cyclic dependencies between Spring Modulith modules.
2. Controllers must return DTOs, never JPA `@Entity` classes.
3. Repositories are package-private or accessed only via module `@Service` APIs / domain events.
4. Cross-module mutations occur through explicit application service facades or Spring Modulith persisted domain events (`@ApplicationModuleListener`).

## 3. Frontend Architecture (`apps/web`)
- `src/app/core/`: Auth/session service, CSRF/tenant interceptors, RFC 9457 error mapper, STOMP & SSE realtime clients, i18n (`en-IN`, `hi-IN`), PWA update/connectivity signals.
- `src/app/shared/ui/`: Design-system tokens & reusable Tailwind/CDK components (AppShell, Sidebar, Header, Breadcrumbs, OrgSwitcher, KpiCard, DataTable, FilterBar, StatusBadge, Stepper, Dialog, Toast, Empty/Error/Skeleton states, ChartWrapper, BracketSvg, CourtCalendar).
- `src/app/features/`: Lazy-loaded feature routes:
  - `marketing/` (SSR/prerendered public SaaS website)
  - `auth/` (login, register org, verify email, forgot/reset password, onboarding, 401/403)
  - `org/` (dashboard, my-organizations, team & roles, billing & subscription, settings)
  - `tournaments/` (list, 7-step wizard, overview, categories, staff, rules)
  - `players/` & `registrations/` (directory, import, registration dashboard, entry details)
  - `draws/` (draw dashboard, seeding, SVG bracket editor, round-robin/groups)
  - `scheduling/` (venues, courts, timeline, calendar, conflicts, auto-schedule)
  - `operations/` & `scoring/` (command center, queue, singles/doubles umpire scoring, court display)
  - `results/` & `certificates/` (results, standings, templates, preview, bulk issue)
  - `payments/` (transactions, entry fees, refunds, reconciliation)
  - `analytics/` (analytics dashboards, report builder, notifications)
  - `public-portal/` (`/t/:slug/**`, SSR-friendly public tournament pages + `/verify/:certCode`)
  - `platform-admin/` (`/admin/**` isolated super-admin shell)
