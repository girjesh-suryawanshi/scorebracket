# Phase 00 — Discovery Report, Risk Register & Environment Audit

**Status:** `IMPLEMENTED_UNVERIFIED` (awaiting Phase 00 Gate Approval)  
**Authoritative Spec:** [MASTER_DEVELOPMENT_PROMPT.md](../../design/MASTER_DEVELOPMENT_PROMPT.md)

## 1. Repository Audit (As of 2026-11-27)
- **Existing Files:**
  - `README.md` (reference pack overview)
  - `design/AGENTS.md` (persistent agent rules; to be mirrored/linked at repo root in Phase 01 if required)
  - `design/MASTER_DEVELOPMENT_PROMPT.md` (authoritative V3.0 specification)
  - `design/screen-inventory.md` & `design/screen-inventory.csv` (51 entries: 43 active candidate PNGs, 7 archived MatchArena references, 1 archived generic reference)
  - `design/contact-sheet.jpg` & `design/ui-reference-images/` (43 PNG files across 9 feature directories)
- **Application Code:** None (`apps/web/`, `apps/backend/`, `contracts/`, `infrastructure/`, `tests/` do not exist).
- **Version Control:** Git is not yet initialized (`.git/` absent; scheduled for Phase 01).
- **Archived Assets Discrepancy:** Entries `021` and `044`–`050` appear as thumbnails in `design/contact-sheet.jpg` and rows in `screen-inventory.csv`, but their standalone PNG files are absent from `design/ui-reference-images/`. Because they are explicitly `Archived` and legacy MatchArena branding is forbidden, no impact on implementation.

## 2. Local Development Environment Audit
| Tool | Observed Version / Status | Notes / Action |
|---|---|---|
| OS | Windows 11 (`amd64`) | Target host |
| Java | `21.0.9` LTS (`C:\Program Files\Java\jdk-21`) | Matches Java 21 LTS requirement |
| Maven | `3.9.14` (`F:\maven`) | Ready for Spring Boot build |
| Node.js | `v24.14.1` | Ready for Angular LTS |
| npm | `11.11.0` | PowerShell blocks `npm.ps1` (`PSSecurityException`); invoke `npm.cmd` / `npx.cmd` or configure user execution policy |
| Git | `2.53.0.windows.2` | Ready to initialize in Phase 01 |
| Docker / Compose | `29.6.1` / `v5.3.0` | Required for local PostgreSQL, Redis, MinIO |
| PostgreSQL / Redis (native) | Not installed locally | Provided via `docker-compose.yml` and Testcontainers |
| Gradle / Python | Not installed | Not required (Maven + Node/Java stack) |

## 3. Reconciliations Against Authoritative Web-First Scope
1. **Native Android/iOS Exclusion:** No native mobile workspace or Gradle project will be created. APIs (`/api/v1`), OpenAPI specs, idempotent scoring commands, optimistic locking (`version`), and OAuth2/OIDC-compatible auth boundaries are preserved for future clients.
2. **Badminton-Only Current Release:** Only Badminton is implemented (`SportDefinition`, `ScoringRuleSet`, `MatchStateMachine` abstractions keep other sports decoupled without implementing them).
3. **Mockup vs. Business Rule Conflicts Identified in Reference Images:**
   - `051-landing-page-alternative.png` shows unapproved commercial claims (`14-Day Free Trial`, `No Credit Card Required`) and `Online & Offline` live scoring claims. Master spec forbids inventing pricing/trial policies or claiming native-grade offline scoring.
   - `031-singles-scoring.png` displays Game 1 `21-18` simultaneously with `11-9`; `043-doubles-scoring.png` shows `Team A Wins the Match!` (`21-18, 21-18`) while status reads `In Progress` and contains a typo (`Faulb`). Server-side scoring state machine overrides invalid sample states.
   - `009-competition-categories.png` (`12` total vs `94 + 26`) and `007-analytics-reports.png` (`R16: 64, QF: 32, SF: 16, Final: 8`) show inconsistent placeholder counts. All production metrics will be queried directly from PostgreSQL.
   - `027-login-page.png` includes Google/Microsoft/Apple OAuth buttons and Magic Link; these are gated behind configured/tested provider flags.
4. **Missing Screen References:** Public subpages, auth recovery/verification/error screens, org switcher/RBAC/settings, subscription plans/usage, tournament wizard steps 2–7, registration dashboard/public entry/partner invite, mobile umpire view, TV court display, public tournament portal, notification center, and platform super admin screens lack standalone PNGs and are mapped in [screen-inventory.md](../../design/screen-inventory.md) using the approved design system.

## 4. Risk Register
| ID | Risk | Severity | Impact | Mitigation | Target Phase |
|---|---|---|---|---|---|
| R-01 | Unapproved commercial pricing/trial/refund policies cause rework or legal exposure | High | Blocks Phase 06 & 10 production | Database-driven plans/entitlements; track policy approval as explicit release blocker | 06, 10, 19 |
| R-02 | Cross-tenant data leak across REST, WebSocket/STOMP, SSE, S3 exports, or Redis cache | Critical | Security & compliance breach | Mandatory `organization_id` scoping, non-bypass PostgreSQL RLS evaluation, tenant-prefixed cache/S3 keys, automated cross-tenant integration tests | 05, 14, 17, 19 |
| R-03 | Concurrent scoring race conditions or duplicate commands corrupt match state | High | Wrong winner / bracket progression | Pessimistic/optimistic locking on match/session, unique `event_id` idempotency check before version check, atomic transactional outbox | 14 |
| R-04 | Razorpay webhook replay, signature bypass, or frontend-trusted payment success | Critical | Fraudulent paid registrations/subscriptions | Raw-body HMAC SHA-256 verification, `payment_webhook_events` idempotency table, never trust client callback alone | 10 |
| R-05 | Minor player PII exposure (`<18` categories) & DPDP Act non-compliance | High | Legal release blocker | Parental/guardian consent records, masked PII on public portal/exports, legal review gate | 09, 16, 19 |
| R-06 | Silent regeneration of published draws or score edits corrupting downstream matches | High | Tournament integrity failure | Immutable draw version snapshots, block regeneration once matches start unless explicit audited override, correction events instead of deletion | 11, 14, 15 |
| R-07 | Windows PowerShell `npm.ps1` restriction breaks local/agent scripts | Low | Dev friction | Document `npm.cmd` / `npx.cmd` in developer setup and CI uses Linux runners | 01 |
| R-08 | Unbounded PDF/Excel report generation blocks API threads | Medium | Latency spike / OOM | Async `report_jobs` queue with bounded concurrency and signed S3/authorized downloads | 17 |

## 5. Deployment & NFR Strategy (Subject to Phase 00 Approval)
- **Local / Staging:** Docker Compose (`nginx`, `web-ssr`, `backend`, `postgres:16`, `redis:7`, `minio`, `mailpit` for dev SMTP).
- **Production Baseline:** Containerized services behind Nginx TLS termination, managed or dedicated PostgreSQL 16 with PITR + encrypted daily backups & tested restore drill, Redis 7, S3-compatible object storage, OpenTelemetry + Prometheus + Grafana + structured JSON logs with correlation IDs.
- **Proposed NFR Targets (Requires Confirmation):**
  - Public SSR pages LCP `<= 2.5s` p75 (simulated broadband/4G baseline).
  - Standard non-report REST APIs `p95 < 500ms` under agreed pilot concurrency.
  - Live score commit-to-SSE broadcast `< 1s` p95 under normal network conditions.
  - Defined pilot capacity target (e.g., 10 concurrent active tournaments, 16 active scoring courts, 1,000 concurrent public SSE viewers — confirm before Phase 19 load tests).
