# MatchArena — UI/UX Modernization, Premium Experience & Functional Enhancement Plan

**Date:** 2026-12-22  
**Scope:** Web SaaS (`apps/web` Angular 21 + Tailwind CSS + CDK; `apps/backend` Java 21 + Spring Boot + PostgreSQL)  
**Active Sport:** Badminton (extensible `SportProfileRegistry` ready for future multi-sport expansion)

---

## 1. Phase 1 Audit Findings

### 1.1 Existing Frontend & Backend Modules Audited
- **Design Tokens & Shared Primitives (`apps/web/src/styles.css`, `shared/ui/*`):**
  - Currently uses older `#06182F / #0755FF / #00DCE5` tokens and `TournamentOS` logo strings while `public-tournaments-directory.page.ts` already uses `MatchArena`.
  - Lacks dedicated animation keyframes (`prefers-reduced-motion` compliant), breadcrumb bar, and multi-sport profile registry abstraction.
- **Public Landing & Tournament Discovery (`landing.page.ts`, `marketing-layout.component.ts`, `PublicTournamentService.java`, `PublicTournamentController.java`):**
  - `landing.page.ts` renders static marketing copy (`"Run tournaments. Not spreadsheets."`) and static sample scoreboard with **zero** live DB tournament discovery sections (`Live`, `Registration Open`, `Upcoming`, `Recently Completed`).
  - `PublicTournamentSummaryDto` lacks `description`, `sportCode`, `categoryCount`, `categoryNames`, `registeredCount`, `showParticipantCount`, `isRegistrationOpen`, and `winnersSummary`.
- **Authentication Experience (`features/auth/*`):**
  - `login.page.ts` uses a dark split layout, `register.page.ts` uses a light header + split form, while `verify-email.page.ts`, `forgot-password.page.ts`, `reset-password.page.ts`, and `auth-status.page.ts` are plain centered cards with inconsistent framing and no badminton motion/storytelling.
- **Organizer Dashboard & Sidebar (`admin-layout.component.ts`, `org-dashboard.page.ts`, `OrganizationDashboardService.java`):**
  - **Bug detected:** `org-dashboard.page.ts` passes `variant="empty"` (invalid input name for `TosStatePanelComponent` `kind`) and unconditionally shows `"No active tournaments yet — Phase 08"` and `"No matches currently live"` even when live DB tournaments/matches exist.
  - `OrganizationDashboardService.getSummary()` does not yet return real `tournaments` list, `liveMatchFeed`, `upcomingMatches`, `pendingRegistrations`, `todaysMatches`, or `activeCourts` counts.
  - `admin-layout.component.ts` uses static dot icons without role/permission filtering, grouped sections, or a **12-step Guided Tournament Workflow checklist** (`What have I completed, and what should I do next?`).
- **Certificate Templates & PDF Engine (`V023`, `CertificateEntities.java`, `CertificateService.java`, `CertificatePdfGenerator.java`, `certificates.page.ts`):**
  - Currently uses one plain blue/amber layout regardless of `WINNER`, `RUNNER_UP`, or `PARTICIPATION`.
  - Lacks distinct template presets per type (`Premium Gold`, `Championship`, `Modern Sports`, `Minimal Professional`, `Silver Achievement`, `Elegant Professional`, `Classic Participation`, `Modern Minimal`, `Sports Event`), org/tournament logo upload, player photograph rendering (`includePlayerPhoto`), dynamic placeholder interpolation (`{{PLAYER_NAME}}`, `{{TOURNAMENT_NAME}}`, etc.), Portrait/Landscape A4 orientation, typography/alignment/background style customization, selective recipient issuance, individual PDF, and bulk ZIP export.
- **Live Scoring (`live-match-scorer.page.ts`, `public-live-scoring.page.ts`):**
  - Shows toast-only feedback on match completion; lacks non-blocking **Set Victory** and **Match Victory** celebration overlays, sound toggle, and interactive 3D-perspective singles/doubles badminton court visualization.

---

## 2. 7-Phase Implementation Plan

1. **Phase 1 — Design Audit & Foundation:** Palette & animation tokens in `styles.css`, `MatchArena` `TosBrandLogoComponent`, `SportProfileRegistry` (`BADMINTON` active + multi-sport schema contract), `MaBreadcrumbsComponent`, `MaSportBadgeComponent`.
2. **Phase 2 — Public Website & Live Tournament Discovery:** Extend `PublicTournamentService.PublicTournamentSummaryDto` (backward-compatible JSON fields + category/count/winner metadata), redesign `landing.page.ts` (`"Every Tournament. One Powerful Platform."`), search/filter + dynamic sections (`Live`, `Registration Open`, `Upcoming`, `Recently Completed`), `How MatchArena Works`, capabilities, why organizers choose MatchArena, CTA, and polished marketing header/footer.
3. **Phase 3 — Authentication Experience:** Unified `AuthShellComponent` with badminton visual panel, subtle background animations, clean card framing across Login, Organization Registration, Email/OTP Verification, Forgot Password, Reset Password, Session Expired, and Access Denied, preserving all form IDs, routes, and security rules.
4. **Phase 4 — Organizer Dashboard & Guided Sidebar:** Extend `OrganizationDashboardService` with real DB tournament list, pending registrations, today's matches, active courts, live scoreboard items, and upcoming schedule; add grouped permission-filtered sidebar + 12-step guided tournament workflow tracker (`Not Started` / `In Progress` / `Completed` / `Action Required` / `Waiting`) + `"What's Next"` banner; eliminate Phase 08 stub panels on `org-dashboard.page.ts`.
5. **Phase 5 — Certificate Template System & PDF/ZIP Engine:** Add `V023__enhanced_certificate_templates_and_assets.sql`, extend `CertificateTemplateEntity`, `CertificateService`, `CertificateController` (logo upload, preset library, recipient selective issue, ZIP export), and `CertificatePdfGenerator` (distinct Winner / Runner-Up / Participation layouts, landscape/portrait, fonts, backgrounds, org/tournament logos, player photo crop/embed, placeholder interpolation), plus visual template gallery & live editor matching PDF output on `certificates.page.ts`.
6. **Phase 6 — Animations, Celebrations & 3D Court Visualization:** Build `MaCelebrationOverlayComponent` (Web Audio toggleable chime + CSS confetti/petals + trophy) triggered strictly on backend-confirmed set/match completion (idempotent per game/match, never on undo/stale state), plus interactive perspective 3D/SVG singles & doubles badminton court (`MaCourtVisualizerComponent`) for `live-match-scorer.page.ts` and `public-live-scoring.page.ts`.
7. **Phase 7 — Responsive & Regression QA:** Update `marketing.spec.ts` hero headline expectation, add comprehensive tests (`ui-modernization.spec.ts`, `CertificateEnhancementsIntegrationTest`), verify desktop/tablet/mobile (`360`, `390`, `768`, `1440`), ESLint, Angular SSR build, Vitest, Maven integration tests, and full Playwright E2E regression.
