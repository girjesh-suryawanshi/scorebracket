# TournamentOS Production Operations, Observability & Rollback Runbook

## 1. Observability & Telemetry
- **Liveness / Readiness:** `GET /actuator/health/liveness` and `GET /actuator/health/readiness` (public probes for Kubernetes/load balancers).
- **Prometheus Metrics:** `GET /actuator/prometheus` and `GET /actuator/metrics` (authenticated via `PLATFORM_SUPER_ADMIN` or internal VPC scrape network). Key metrics to chart in Grafana:
  - HTTP server latency (`http_server_requests_seconds` p95 & p99 by URI)
  - HikariCP connection pool (`hikaricp_connections_active`, `hikaricp_connections_pending`)
  - JVM memory/GC (`jvm_memory_used_bytes`, `jvm_gc_pause_seconds`)
  - STOMP WebSocket sessions & report queue depth (`GET /api/v1/admin/health`)
- **Correlation Tracing:** Every HTTP request carries `X-Correlation-Id` injected into SLF4J MDC (`CorrelationIdFilter`) and RFC 9457 `ProblemDetail` payloads + `audit_logs.correlation_id`.

## 2. Automated PostgreSQL 17 Backup & Restore Drill
- **Daily Physical/Logical Backup:**
  ```bash
  pg_dump --format=custom --no-owner --no-privileges -h "$DB_HOST" -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f "tournamentos-$(date +%Y%m%d%H%M).dump"
  ```
- **Verified Restore Procedure:**
  1. Provision isolated target database (`createdb -U "$POSTGRES_USER" tournamentos_restore`).
  2. Restore backup: `pg_restore --clean --if-exists --no-owner -d tournamentos_restore <backup.dump>`.
  3. Validate row counts across `organizations`, `tournaments`, `registrations`, `matches`, `payment_orders`, `financial_ledger_entries`, and `audit_logs`.
  4. Re-point connection secret only after smoke health check passes.

## 3. Deployment Rollback Strategy
- **Stateless Application Rollback:** Blue/green or rolling container image tag revert on API + SSR web pods (Angular SSR + Spring Boot stateless cookie sessions stored in PostgreSQL `sessions` table survive pod replacement cleanly).
- **Database Schema Policy:** Flyway migrations (`V001`–`V018`) are strictly forward-only. Never edit applied migrations in production; deploy a compensating forward migration `V019+` if rollback requires schema reversal.
- **Incident Containment:** Use Platform Super Admin (`/admin/organizations/:id`) to suspend compromised tenants with mandatory documented audit reason and inspect `audit_logs` by `correlationId`.
