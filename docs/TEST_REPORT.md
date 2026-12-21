# TournamentOS — Final Release Verification & Test Report

**Release Scope:** Web SaaS only (Angular 21 SSR + Tailwind CSS + Spring Boot 3.4.5 / Spring Modulith 1.3.5 / Java 21 / PostgreSQL 17) — Badminton only.
**Verification Date:** 2026-11-28

---

## 1. Executed Test & Verification Matrix

| Suite | Scope | Result | Timing / Evidence |
| :--- | :--- | :--- | :--- |
| **Backend (`mvn verify`)** | 21 JUnit test classes (`ArchitectureTest`, unit tests, Testcontainers PostgreSQL 17 integration suites, `PlatformAdminIntegrationTest`, `ProductionReadinessIntegrationTest`) | **31 / 31 passed** (`0` failures, `0` errors, `0` skipped) | 08:01 min; packaged `tournamentos-backend-0.1.0-SNAPSHOT.jar` cleanly |
| **Frontend Lint (`eslint .`)** | Strict Angular + TypeScript lint rules across `apps/web` | **Passed** (`0` errors) | Verified after final code edit |
| **Frontend Production Build (`ng build`)** | Browser bundles + Angular SSR (`server.mjs`) + static route prerendering | **Passed** (`9` prerendered static routes, `0` errors) | 66.11 s |
| **Frontend Unit Tests (`npm test` / Vitest)** | `design-system.spec.ts` (5) + `app.spec.ts` (2) | **7 / 7 passed** (`0` failures) | 16.43 s |
| **Browser E2E (`npx playwright test --workers=2`)** | Full 21-spec regression across Phases 01–19 including 2-tab STOMP realtime, mobile touch scoring, public SSR portal, Platform Super Admin, and full lifecycle E2E (`full-lifecycle-e2e.spec.ts`) | **21 / 21 passed** (`0` failures) | 1.6 min against live `:8089` API + `:4201` Angular SSR |
| **PostgreSQL 17 Backup & Restore Drill** | `pg_dump --format=custom` + `createdb` + `pg_restore` + public schema table count verification | **Passed** (`71 / 71` public tables restored) | Dump: `758 ms`; Restore: `11,737 ms` |
| **PostgreSQL 17 `EXPLAIN (ANALYZE, BUFFERS)`** | Hot-path queries on `tournaments`, `registrations`, and `audit_logs` | **Passed** (all `< 50 ms`) | Asserted in `ProductionReadinessIntegrationTest` |
| **Security & Perimeter Audit** | `/api/v1/admin/**` strict `ROLE_PLATFORM_SUPER_ADMIN` (`403` for `ORG_OWNER`), `/error` AccessDeniedHandler (`403`), cross-tenant `403` sweep, `DRAFT` public `404` gating, CSP/XFO/nosniff/Permissions-Policy headers, `/actuator/prometheus` auth gating, OpenAPI `/v3/api-docs` | **Passed** | Verified in `PlatformAdminIntegrationTest`, `ProductionReadinessIntegrationTest`, and `platform-admin.spec.ts` |

### 1.1 Backend Test Breakdown (`mvn verify`)
- `ArchitectureTest`: 4/4 (Spring Modulith module DAG verification, no controller-to-entity leakage, constructor-only injection)
- `AuthIntegrationTest`: 2/2
- `FoundationIntegrationTest`: 4/4
- `PublicContactIntegrationTest`: 2/2
- `ResultsStandingsUnitTest`: 2/2 (including 3-way BWF game-diff tiebreaker fix and 2-way H2H precedence test)
- `ScoringUnitTest`: 2/2
- `AnalyticsAndReportingIntegrationTest`, `DrawEngineIntegrationTest`, `MatchOpsIntegrationTest`, `OrganizationAdminIntegrationTest`, `PaymentIntegrationTest`, `PlatformAdminIntegrationTest`, `ProductionReadinessIntegrationTest`, `PublicPortalIntegrationTest`, `RegistrationIntegrationTest`, `ResultsAndCertificatesIntegrationTest`, `SchedulingIntegrationTest`, `ScoringIntegrationTest`, `SubscriptionIntegrationTest`, `TenantIsolationIntegrationTest`, `TournamentIntegrationTest`: 1/1 each

### 1.2 Defects Discovered & Fixed During Final Regression
1. **Spring Security Tomcat `/error` Dispatch Masking (`SecurityConfig.java`):** Under live Tomcat (`spring-boot:run`), `AccessDeniedException` forwarded to `/error`, where `OncePerRequestFilter` skipped re-authentication and returned `401` instead of `403`. Added an explicit JSON `accessDeniedHandler` (`403 Forbidden`) and permitted `/error` dispatch. Verified via Playwright `platform-admin.spec.ts` and `PlatformAdminIntegrationTest`.
2. **BWF Round-Robin Tie-Breaker Non-Transitivity (`StandingsCalculator.java`):** Pairwise head-to-head comparison inside `Comparator` violated strict weak ordering during 3-way win ties (`A > B > C > A`). Fixed to apply head-to-head immediately on exact 2-way ties and evaluate transitive `gameDiff -> pointDiff -> pointsFor` first for 3+-way ties.

---

## 2. Operational & External Release Blockers (Disclosed)

The following items are external to application code/local workstation execution and must be completed before production launch:
1. **External Infrastructure & Container Registry Access:** On this Windows host, local Docker TLS could not pull uncached external images (`redis:7`) or online vulnerability databases (OWASP Dependency-Check / Trivy). All backend auth/rate-limiting gracefully used in-memory fallbacks; live Redis cluster validation, container CVE scanning in CI, and distributed k6 load soak testing should run in the target CI/staging VPC before cutover.
2. **Payment Gateway Production Credentials:** Sandbox Razorpay-compatible HMAC verification and ledger isolation are verified; live Razorpay merchant keys, webhook secret, and Razorpay Route / settlement compliance approval remain required.
3. **Email & DNS Configuration:** Production SMTP credentials and DNS (`SPF`, `DKIM`, `DMARC`) verification are required for live email delivery (`dev`/`test` tokens are surfaced in logs/headers only outside `prod`).
4. **Legal & Stakeholder Sign-Off:** Production Terms of Service, Privacy Policy, Refund Policy, DPDP minor consent legal review, and pilot tournament stakeholder approval remain gating steps prior to production DNS cutover (see `docs/RUNBOOK.md` for deployment/backup/rollback operations).
