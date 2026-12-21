# Phase 03 — Public SaaS Website

**Status:** `PLANNED`

## Scope & Deliverables
- **Routes (SSR / Prerendered):** `/` ([005-landing-page.png](../../design/ui-reference-images/00-marketing/005-landing-page.png)), `/features`, `/solutions/:segment` (schools, colleges, academies, clubs, companies, associations), `/pricing` (reads DB `subscription_plans` when available or safe placeholder notice pending Phase 06 pricing approval), `/about`, `/contact`, `/faq`, `/legal/terms`, `/legal/privacy`, `/legal/refunds`.
- **Backend API:** `POST /api/v1/public/contact` (Jakarta Validation, Redis IP rate limiting, SMTP notification + persistence/audit).
- **SEO & Metadata:** Dynamic title/description/canonical/Open Graph tags, `sitemap.xml`, `robots.txt` (disallowing `/app`, `/admin`, `/auth`, `/umpire`), JSON-LD `SoftwareApplication` structured data.
- **Content Integrity:** Zero fake testimonials, zero fabricated customer counts, zero unapproved trial/offline claims.

## Verification & Exit Gate
- SSR `curl` / Playwright checks verify crawlable HTML meta tags and `robots.txt` exclusions.
- Contact form submission & rate-limiting integration tests pass.
- Responsive & visual comparison against `005-landing-page.png` across all 6 viewports; legal pages flagged for pre-launch legal review.
