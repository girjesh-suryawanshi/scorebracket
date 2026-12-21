# Phase 01 — Project Foundation

**Status:** `PLANNED` (Next phase upon Phase 00 approval)

## Scope & Deliverables
1. **Repository & Tooling:** Initialize Git (`main` branch, `.gitignore`, `.env.example`, root `README.md` / `AGENTS.md` pointer).
2. **Backend (`apps/backend`):** Java 21 LTS, Spring Boot 3.x Maven project, Spring Modulith, Spring Security, JPA/Hibernate (`ddl-auto=validate`), Flyway (`V001__baseline_extensions.sql` with `pgcrypto`/`btree_gist`), Springdoc OpenAPI, Actuator (`/actuator/health/readiness`, `/liveness`), ArchUnit module/layer tests, Testcontainers PostgreSQL/Redis test base.
3. **Frontend (`apps/web`):** Angular (stable LTS) with strict TypeScript, standalone components, SSR, Tailwind CSS, Angular CDK, Lucide, Playwright, ESLint/Prettier. Note Windows usage of `npm.cmd`/`npx.cmd`.
4. **Contracts & Infra:** `contracts/openapi/tournamentos-v1.yaml` skeleton, `docker-compose.yml` (PostgreSQL 16, Redis 7, MinIO, Mailpit, Nginx, backend, web), GitHub Actions CI (`build`, `test`, `archunit`, `lint`).
5. **Synthetic Seed Strategy:** Dev/test-only seed profile (`--spring.profiles.active=dev`) with clearly synthetic organizations/tournaments; zero production hardcoded data or secrets.

## Verification & Exit Gate
- `docker compose up -d` starts PostgreSQL, Redis, MinIO cleanly; Flyway migrations apply cleanly from empty DB.
- `mvn verify` (unit + ArchUnit + Testcontainers integration health test) passes.
- `npm.cmd run build` & `npm.cmd run lint` pass in `apps/web`.
- `/actuator/health` and OpenAPI `/v3/api-docs` respond `200 OK`; CI workflow runs green.
