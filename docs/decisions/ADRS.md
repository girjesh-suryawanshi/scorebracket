# Architecture Decision Records (ADRs)

Decisions marked **`PROPOSED (Open Decision)`** reflect safe, configurable provisional defaults derived from `MASTER_DEVELOPMENT_PROMPT.md` and require explicit product/stakeholder confirmation before the dependent phase executes.

---

## ADR-001: Modular Monolith with Spring Modulith & ArchUnit
- **Status:** `APPROVED` (Master Spec Section 2)
- **Context:** TournamentOS spans 29 cohesive domain modules (identity through live scoring, payments, and analytics) with strict transactional consistency requirements (e.g., scoring + progression + outbox; registration + capacity + payment reservation).
- **Decision:** Build `apps/backend` as an API-first Java 21 LTS / Spring Boot modular monolith using Spring Modulith and ArchUnit tests to enforce module boundaries, explicit service interfaces, and domain events. No cross-module repository injection or circular dependencies.
- **Consequences:** Single deployable unit initially, ACID transactions across domain boundaries, and clean extraction path if future scale requires it.

## ADR-002: Angular Standalone + Signals + SSR + Tailwind/CDK UI Architecture
- **Status:** `APPROVED` (Master Spec Sections 2 & 6)
- **Context:** Requires SEO-crawlable public marketing and public tournament portals alongside a dense, responsive SaaS admin workspace and real-time scoring UI.
- **Decision:** Use Angular (current stable LTS) with strict TypeScript, standalone components, Signals (plus `@ngrx/signals` SignalStore for complex stores like scoring/draws), Tailwind CSS with centralized design tokens, Angular CDK, Reactive Forms, Lucide icons, ECharts, FullCalendar, custom SVG bracket renderer, Angular SSR/prerendering for public routes, and Service Worker PWA for static shell caching only (never caching private tenant/payment API responses).
- **Consequences:** Single frontend codebase serves marketing, public portal, admin workspace, and web umpire UI with strict route lazy-loading.

## ADR-003: Multi-Tenant Isolation & PostgreSQL RLS Strategy
- **Status:** `APPROVED (Implementation Detail to Verify in Phase 05)`
- **Context:** Every tenant-owned entity (`tournaments`, `players`, `registrations`, `matches`, `payment_orders`, `certificates`, etc.) must be strictly isolated per organization.
- **Decision:** Enforce defense-in-depth:
  1. Server-side `TenantContext` resolved from authenticated session + active `organization_id` header/route and verified against `organization_memberships`.
  2. Every repository query explicitly scopes by `organization_id`.
  3. Evaluate and enable PostgreSQL Row-Level Security (`FORCE ROW LEVEL SECURITY` using a non-superuser app role and transaction-scoped `SET LOCAL app.current_org_id`) in Phase 05, tested with cross-tenant integration suites.
  4. All Redis keys (`org:{orgId}:...`), S3 object keys (`orgs/{orgId}/...`), STOMP topics, and report jobs include `organization_id`.

## ADR-004: Authentication, Session Security & Future Mobile Readiness
- **Status:** `APPROVED (OAuth/Magic Link Scope: PROPOSED)`
- **Decision:** Web SaaS uses stateful server-backed sessions (PostgreSQL `sessions` + Redis lookup) delivered via `HttpOnly`, `Secure`, `SameSite=Lax` cookies with CSRF protection (`CookieCsrfTokenRepository` / header token). No long-lived tokens in `localStorage`. Auth architecture isolates token issuance behind an auth interface so future mobile clients can adopt OAuth2/OIDC PKCE without refactoring domain modules.
- **Open Decision (Social/Magic Link):** Defer Google/Microsoft/Apple OAuth2 and Magic Link (`027-login-page.png`) behind feature flags in Phase 04 until OAuth client credentials and SMTP delivery are provisioned and tested.

## ADR-005: Authoritative Scoring, Event Sourcing Lite & Realtime Distribution
- **Status:** `APPROVED` (Master Spec Section 8)
- **Decision:** Server is sole authority for match state and score progression. Every scoring command carries `(matchId, scoringSessionId, eventId, expectedVersion, action, payload)`. Server executes inside one DB transaction: verify tenant/umpire/session ownership -> check duplicate `eventId` (return idempotent result before version check) -> validate `expectedVersion` -> run `MatchStateMachine` -> append immutable `scoring_events` -> update `match_games`/`matches` -> insert `outbox_events`. Outbox relays committed state via Redis Pub/Sub to STOMP `/topic/...` (authenticated consoles/court displays) and SSE `/api/v1/public/tournaments/{slug}/live-stream` (read-only spectators), each carrying monotonic `sequence` numbers for gap detection and snapshot resync.
- **Offline Policy:** Online authoritative scoring is mandatory in v1. No unverified offline queue claims.

## ADR-006: Financial Domain Separation & Razorpay Provider Abstraction
- **Status:** `APPROVED` (Settlement & Fee Policy: `PROPOSED / RELEASE BLOCKER`)
- **Decision:** Strictly separate SaaS subscription billing (`subscriptions`, `subscription_invoices`) from tournament entry fees (`payment_orders`, `payment_transactions`, `refunds`, `financial_ledger_entries`). Wrap Razorpay behind `PaymentGatewayProvider` so sandbox mocks work strictly in dev/test profiles and production uses verified raw-body webhook signatures (`X-Razorpay-Signature`) with `payment_webhook_events` deduplication.
- **Open Decision (Settlement/Commission):** Provisional model supports configurable organizer entry-fee settlement tracking without assuming platform escrow/payout custody until merchant onboarding & legal sign-off are completed (Phase 10/19 blocker).

## ADR-007: UI Reference Variant Selection
- **Status:** `PROPOSED (Open Decision)`
- **Provisional Defaults (pending user confirmation):**
  - Landing Page: **`005-landing-page.png`** as primary layout (avoids unapproved trial/offline copy in `051`; retains `051`'s clean device-mockup + trust-category bar style only with verified copy).
  - Draws: **`033-knockout-bracket-editor.png`** / **`018-knockout-draw.png`** for bracket view + **`006`/`042`** for tab/card summary.
  - Scheduling: **`028-court-scheduling-board.png`** for Overview tab + **`001-scheduling-dashboard.png`** for Court Timeline tab + **`019-court-scheduling-calendar.png`** for Day Calendar tab.
  - Live Scoring: **`031-singles-scoring.png`** / **`043-doubles-scoring.png`** layout structure with **`036-live-scoring-controls.png`** touch controls, strictly obeying BWF scoring state rules (fixing mockup score contradictions).
  - Results: **`016-results-standings.png`** primary layout + **`032-awards-results.png`** podium summary.
  - Payments: **`002-payments-billing-dashboard.png`** primary layout.
  - Analytics: **`007-analytics-reports.png`** / **`015-analytics-overview.png`** primary layout + **`010-generate-report.png`** & **`040-report-view.png`** for report workflow.

## ADR-008: Commercial Pricing, Trials & Entitlements
- **Status:** `PROPOSED (Open Decision — Release Blocker for Phase 06)`
- **Decision:** Implement database-driven `subscription_plans` and `plan_entitlements` (no hardcoded prices or trial days in frontend/backend code). Seed synthetic dev-only tiers in `dev`/`test` profiles; require explicit stakeholder approval of commercial plan catalog, currency (`INR`), trial duration, and grace period before Phase 06 gate.

## ADR-009: Official Badminton Ruleset Configurations
- **Status:** `PROPOSED (Open Decision)`
- **Provisional Default:** Seed a versioned default ruleset (`badminton_bwf_3x21_v1`: Best of 3 games, 21 points rally scoring, 2-point lead from 20-all, cap at 30, interval at 11, 2-min game break, singles/doubles court-side service rules) plus configurable tournament/category presets (`1x21`, `3x15`). Exact "official" labeling awaits regulatory verification before Phase 08/14 release.

## ADR-010: Privacy, Minor Consent & Localization Architecture
- **Status:** `PROPOSED (Open Decision — Legal Release Blocker)`
- **Provisional Default:** India primary market (`Asia/Kolkata` org-configurable timezone, `INR` minor units in paise), `en-IN` default locale with Angular i18n/translation scaffolding for `hi-IN`. Players `< 18` years require guardian details and explicit `consent_records` before registration completion; public portal & unauthenticated endpoints mask minor contact/DOB PII. Final Terms, Privacy, Refund, and DPDP policies require legal review before Phase 19 launch.
