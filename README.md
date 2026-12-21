# TournamentOS

Multi-tenant commercial badminton tournament management SaaS platform.

## Technology Stack
- **Frontend (`apps/web`):** Angular (v21 LTS), strict TypeScript, standalone components, Signals, Tailwind CSS, Angular CDK, SSR, PWA, Playwright.
- **Backend (`apps/backend`):** Java 21 LTS, Spring Boot, Spring Modulith, Spring Security, JPA/Hibernate, Flyway, PostgreSQL 16, Redis 7, OpenAPI 3.1, ArchUnit, Testcontainers.
- **Infrastructure:** Docker Compose, Nginx, MinIO (local S3), Mailpit (local SMTP), GitHub Actions CI.

## Documentation
- [Master Specification](design/MASTER_DEVELOPMENT_PROMPT.md)
- [Progress Tracker](docs/PROGRESS.md)
- [System Architecture](docs/architecture/system-architecture.md)
- [Database ER Plan](docs/architecture/database-er-plan.md)
- [Phase Plans](docs/phases/phase-01.md)

## Quick Start (Local Development)
1. Copy `.env.example` to `.env` and start backing services:
   ```powershell
   docker compose up -d postgres redis minio mailpit
   ```
2. Run backend (`dev` profile):
   ```powershell
   cd apps/backend
   mvn spring-boot:run "-Dspring-boot.run.profiles=dev"
   ```
3. Run frontend (`apps/web`):
   ```powershell
   cd apps/web
   npm.cmd install
   npm.cmd start
   ```
4. Verify backend tests (uses Testcontainers):
   ```powershell
   cd apps/backend
   mvn verify
   ```
