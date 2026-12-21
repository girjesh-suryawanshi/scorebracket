# Phase 04 — Authentication and Organization Onboarding

**Status:** `PLANNED`

## Scope & Deliverables
- **Flyway Schema:** `users`, `organizations`, `organization_memberships`, `roles`, `permissions`, `role_permissions`, `sessions`, `verification_tokens`, `file_assets`, `audit_logs`.
- **Backend (`identity`, `organizations`, `audit`):**
  - `POST /api/v1/auth/register-organization` (transactional user + org + `ORG_OWNER` membership + email verification token).
  - `POST /api/v1/auth/verify-email`, `POST /api/v1/auth/login` (Argon2id/BCrypt, `HttpOnly; Secure; SameSite=Lax` session cookie + CSRF token), `POST /api/v1/auth/logout` (session revocation), `POST /api/v1/auth/forgot-password` & `reset-password` (single-use expiring hashed tokens).
  - Redis rate limiting on login/reset/register; email templates via Mailpit in dev.
  - Org onboarding endpoint (`POST /api/v1/organizations/{orgId}/onboarding`, logo upload to S3/MinIO with MIME/size validation).
- **Frontend (`auth/`):** `/auth/login` (`027`), `/auth/register` (`003`), `/auth/verify-email`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/onboarding`, `/session-expired`, `/unauthorized`. Social OAuth / Magic Link buttons hidden behind config flags until credentials exist.

## Verification & Exit Gate
- Integration tests for duplicate email, expired/reused verification & reset tokens, CSRF rejection, brute-force rate limit, and logo upload MIME rejection.
- Playwright E2E + visual verification of `/auth/register` (`003`) and `/auth/login` (`027`) across desktop & mobile.
