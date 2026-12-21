# Phase 19 — Production Readiness and Release

**Status:** `PLANNED`

## Scope & Deliverables
- **End-to-End & Regression Verification:** Full lifecycle Playwright E2E (register org -> verify -> onboard -> subscription -> tournament 7-step wizard -> publish -> singles/doubles entries -> Razorpay sandbox payment -> close -> draws -> schedule -> umpires -> check-in -> live scoring -> progression -> results -> QR certificates -> reports -> reconciliation).
- **Security, Performance & Reliability:**
  - Cross-tenant & RLS penetration test suite across REST, STOMP, SSE, S3, exports.
  - Dependency & container vulnerability scans (OWASP Dependency-Check / Trivy), CSP/HTTPS/security headers audit.
  - Query plan (`EXPLAIN ANALYZE`) review on hot paths; load tests verifying agreed NFRs (public LCP `<= 2.5s` p75, non-report API `p95 < 500ms`, realtime latency & concurrent capacity).
  - OpenTelemetry + Prometheus/Grafana dashboards, structured logging, automated PostgreSQL backup & verified restore drill, rollback runbook.
- **External & Legal Release Blockers:**
  - Production Razorpay live credentials, merchant settlement/Route approval, SMTP/DNS (`SPF`/`DKIM`/`DMARC`), legal sign-off on Terms/Privacy/Refund/DPDP minor consent, and pilot tournament sign-off.
  - Produce final `docs/TEST_REPORT.md` and release readiness checklist disclosing any remaining limitations.

## Verification & Exit Gate
- Zero critical/high unresolved vulnerabilities or tenant isolation defects.
- Backup restore & rollback drills documented with measured timings.
- Explicit user/stakeholder approval required before any production deployment.
