# Phase 16 — Public Tournament Portal

**Status:** `PLANNED`

## Scope & Deliverables
- **Backend (`public_portal`):**
  - Public slug endpoints (`/api/v1/public/tournaments/{slug}/...`) returning ONLY published tournament data (draft/private returns `404`; minor & private player PII masked).
  - Public player registration + Razorpay checkout integration (no SaaS subscription required for players), player status/schedule/certificate lookup, SSE live scoreboard stream, QR certificate verification endpoint.
- **Frontend (`public-portal/` + PWA):**
  - `/t/:slug` (home/info/categories), `/t/:slug/register`, `/t/:slug/draws`, `/t/:slug/schedule`, `/t/:slug/live`, `/t/:slug/results`, `/player/portal`, `/verify/:certCode`.
  - SSR/Open Graph sharing metadata, dynamic sitemap inclusion for public tournaments, PWA manifest & safe static-shell caching (`ngsw-config.json` explicitly excluding `/api/**` private/payment/live responses).

## Verification & Exit Gate
- Negative tests confirming draft/archived/private tournaments and private PII are never exposed publicly.
- End-to-end public player registration -> payment -> bracket -> live SSE score -> certificate verification flow in Playwright across mobile (`360px`) & desktop (`1440px`).
