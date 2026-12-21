# Screen Inventory & Route Mapping

Reconciled Phase 00 Screen Registry mapping all 51 visual reference entries (`001`–`051`) plus gap screens without standalone mockups to exact Angular routes, roles, responsive requirements (`360`, `390`, `768`, `1024`, `1440`, `1920px`), and target phases.  
**Legacy Rule:** Archived MatchArena screens (`044`–`050`) and `021` are excluded from active branding and standalone files for them are not present in `design/ui-reference-images/`.

## 1. Reference Images Mapped (`001`–`051`)

| ID | Screen | Reference File | Route | Roles | Phase | Variant Status |
|---|---|---|---|---|---|---|
| 005 | Landing Page (Primary) | [005-landing-page.png](ui-reference-images/00-marketing/005-landing-page.png) | `/` | Public | 03 | **Primary candidate** (Provisional ADR-007) |
| 051 | Landing Page (Alt) | [051-landing-page-alternative.png](ui-reference-images/00-marketing/051-landing-page-alternative.png) | `/` | Public | 03 | Alternative (remove unapproved trial/offline copy if used) |
| 027 | Login Page | [027-login-page.png](ui-reference-images/01-authentication/027-login-page.png) | `/auth/login` | Public | 04 | Approved ref (OAuth/Magic Link gated by config) |
| 003 | Organization Registration | [003-organization-registration.png](ui-reference-images/01-authentication/003-organization-registration.png) | `/auth/register` | Public | 04 | Approved ref |
| 024 | Organization Dashboard | [024-organization-dashboard.png](ui-reference-images/02-tournaments-players/024-organization-dashboard.png) | `/app/dashboard` | Org Roles | 07 | Approved ref |
| 041 | Tournament Overview | [041-tournament-overview.png](ui-reference-images/02-tournaments-players/041-tournament-overview.png) | `/app/tournaments/:id/overview` | Org/Director | 08 | Approved ref |
| 035 | Tournament Creation Wizard | [035-tournament-creation-wizard.png](ui-reference-images/02-tournaments-players/035-tournament-creation-wizard.png) | `/app/tournaments/new` | Org Admin+ | 08 | Approved ref (Step 1 of 7; steps 2–7 follow same shell) |
| 009 | Competition Categories | [009-competition-categories.png](ui-reference-images/02-tournaments-players/009-competition-categories.png) | `/app/tournaments/:id/categories` | Org/Director | 08 | Approved ref (KPIs computed from DB) |
| 026 | Player Management Dashboard | [026-player-management-dashboard.png](ui-reference-images/02-tournaments-players/026-player-management-dashboard.png) | `/app/players` | Org/Director/Reg | 09 | Approved ref |
| 013 | Player Management Detail | [013-player-management-detail.png](ui-reference-images/02-tournaments-players/013-player-management-detail.png) | `/app/tournaments/:id/registrations` | Org/Director/Reg | 09 | Approved ref (split list + detail) |
| 022 | Player Profile Panel | [022-player-management-profile-panel.png](ui-reference-images/02-tournaments-players/022-player-management-profile-panel.png) | `/app/players/:playerId` | Org/Director/Reg | 09 | Approved ref |
| 006 | Draws & Fixtures | [006-draws-fixtures.png](ui-reference-images/03-draws/006-draws-fixtures.png) | `/app/tournaments/:id/draws` | Org/Director | 11 | Variant (combine with `033`) |
| 018 | Knockout Draw | [018-knockout-draw.png](ui-reference-images/03-draws/018-knockout-draw.png) | `/app/tournaments/:id/draws` | Org/Director | 11 | Variant (clean bracket view) |
| 033 | Knockout Bracket Editor | [033-knockout-bracket-editor.png](ui-reference-images/03-draws/033-knockout-bracket-editor.png) | `/app/tournaments/:id/draws` | Org/Director | 11 | **Primary candidate** (tabs + bracket + stats) |
| 042 | Draws & Fixtures Overview | [042-draws-fixtures-overview.png](ui-reference-images/03-draws/042-draws-fixtures-overview.png) | `/app/tournaments/:id/draws` | Org/Director | 11 | Variant (fixtures list sub-tab) |
| 001 | Scheduling Dashboard (Timeline) | [001-scheduling-dashboard.png](ui-reference-images/04-scheduling/001-scheduling-dashboard.png) | `/app/tournaments/:id/scheduling` | Org/Director | 12 | **Primary Court Timeline tab** |
| 028 | Court Scheduling Board | [028-court-scheduling-board.png](ui-reference-images/04-scheduling/028-court-scheduling-board.png) | `/app/tournaments/:id/scheduling` | Org/Director | 12 | **Primary Overview tab** |
| 019 | Court Scheduling Calendar | [019-court-scheduling-calendar.png](ui-reference-images/04-scheduling/019-court-scheduling-calendar.png) | `/app/tournaments/:id/scheduling` | Org/Director | 12 | **Primary Day Calendar tab** |
| 008 | Venues & Courts Dashboard | [008-venues-courts-dashboard.png](ui-reference-images/04-scheduling/008-venues-courts-dashboard.png) | `/app/venues` | Org/Director | 12 | **Primary candidate** |
| 029 | Venue Management | [029-venue-management.png](ui-reference-images/04-scheduling/029-venue-management.png) | `/app/venues/:venueId` | Org/Director | 12 | Secondary detail view |
| 017 | Match Operations Command Center | [017-match-operations-command-center.png](ui-reference-images/05-match-operations-scoring/017-match-operations-command-center.png) | `/app/tournaments/:id/operations` | Org/Director/Umpire | 13 | **Primary Command Center** |
| 025 | Match Operations List | [025-match-operations-list.png](ui-reference-images/05-match-operations-scoring/025-match-operations-list.png) | `/app/tournaments/:id/operations/matches` | Org/Director | 13 | Secondary queue/list tab |
| 011 | Live Scoring Dashboard | [011-live-scoring-dashboard.png](ui-reference-images/05-match-operations-scoring/011-live-scoring-dashboard.png) | `/app/scoring` | Org/Director/Umpire | 14 | Live matches overview |
| 012 | Singles Scoring Court View | [012-singles-scoring-court-view.png](ui-reference-images/05-match-operations-scoring/012-singles-scoring-court-view.png) | `/app/scoring/:matchId` | Umpire/Director | 14 | Variant |
| 030 | Live Scoring Match Detail | [030-live-scoring-match-detail.png](ui-reference-images/05-match-operations-scoring/030-live-scoring-match-detail.png) | `/app/scoring/:matchId` | Umpire/Director | 14 | Variant |
| 031 | Singles Scoring | [031-singles-scoring.png](ui-reference-images/05-match-operations-scoring/031-singles-scoring.png) | `/app/scoring/:matchId` | Umpire/Director | 14 | **Primary Singles layout** (fix sample scores) |
| 034 | Live Match Overview | [034-live-match-overview.png](ui-reference-images/05-match-operations-scoring/034-live-match-overview.png) | `/app/scoring/:matchId` | Umpire/Director | 14 | Variant |
| 036 | Live Scoring Controls | [036-live-scoring-controls.png](ui-reference-images/05-match-operations-scoring/036-live-scoring-controls.png) | `/umpire/matches/:matchId` | Umpire | 14 | **Primary touch/mobile controls ref** |
| 043 | Doubles Scoring | [043-doubles-scoring.png](ui-reference-images/05-match-operations-scoring/043-doubles-scoring.png) | `/app/scoring/:matchId` | Umpire/Director | 14 | **Primary Doubles layout** (fix sample state) |
| 016 | Results & Standings | [016-results-standings.png](ui-reference-images/06-results-certificates/016-results-standings.png) | `/app/tournaments/:id/results` | Org/Director | 15 | **Primary Results layout** |
| 004 | Match Results Detail | [004-match-results-detail.png](ui-reference-images/06-results-certificates/004-match-results-detail.png) | `/app/tournaments/:id/results/matches/:matchId` | Org/Director | 15 | Match detail drawer/tab |
| 023 | Results Dashboard | [023-results-dashboard.png](ui-reference-images/06-results-certificates/023-results-dashboard.png) | `/app/tournaments/:id/results` | Org/Director | 15 | Standings/Points sub-tab |
| 032 | Awards & Results | [032-awards-results.png](ui-reference-images/06-results-certificates/032-awards-results.png) | `/app/tournaments/:id/results/podium` | Org/Director | 15 | Final Rankings podium tab |
| 014 | Certificate Management | [014-certificate-management.png](ui-reference-images/06-results-certificates/014-certificate-management.png) | `/app/tournaments/:id/certificates` | Org/Director | 15 | **Primary Certificate Manager** |
| 037 | Certificate Preview | [037-certificate-preview.png](ui-reference-images/06-results-certificates/037-certificate-preview.png) | `/app/tournaments/:id/certificates/preview` | Org/Director | 15 | Preview modal/page |
| 002 | Payments & Billing Dashboard | [002-payments-billing-dashboard.png](ui-reference-images/07-payments/002-payments-billing-dashboard.png) | `/app/payments` | Owner/Finance/Director | 10 | **Primary Payments layout** |
| 039 | Payments & Billing Overview | [039-payments-billing-overview.png](ui-reference-images/07-payments/039-payments-billing-overview.png) | `/app/payments` | Owner/Finance | 10 | Variant |
| 007 | Analytics & Reports | [007-analytics-reports.png](ui-reference-images/08-analytics-reports/007-analytics-reports.png) | `/app/analytics` | Org/Director/Finance | 17 | **Primary Analytics layout** |
| 015 | Analytics Overview | [015-analytics-overview.png](ui-reference-images/08-analytics-reports/015-analytics-overview.png) | `/app/analytics` | Org/Director | 17 | Variant |
| 020 | Tournament Analytics | [020-tournament-analytics.png](ui-reference-images/08-analytics-reports/020-tournament-analytics.png) | `/app/tournaments/:id/analytics` | Org/Director | 17 | Tournament scope analytics |
| 038 | Match Analysis | [038-match-analysis.png](ui-reference-images/08-analytics-reports/038-match-analysis.png) | `/app/tournaments/:id/analytics/matches/:matchId` | Org/Director | 17 | Note: exclude shot heatmaps unless tracking data exists |
| 010 | Generate Report | [010-generate-report.png](ui-reference-images/08-analytics-reports/010-generate-report.png) | `/app/reports/new` | Org/Director/Finance | 17 | **Primary Report Generator** |
| 040 | Report View | [040-report-view.png](ui-reference-images/08-analytics-reports/040-report-view.png) | `/app/reports/:jobId` | Org/Director/Finance | 17 | **Primary Report Viewer** |
| 021 | Generic Dashboard Style Ref | `archive/generic/021-...` (not on disk) | — | — | — | Archived |
| 044–050 | Legacy MatchArena Screens | `archive/legacy-matcharena/044..050` (not on disk) | — | — | — | Archived (do not copy MatchArena branding) |

## 2. Planned Screens Without Standalone Reference PNGs
Implemented using the approved TournamentOS design system (`#06182F`, `#0755FF`, `#F5F7FC`, Inter, 12px cards, 8px inputs) and verified across all 6 responsive breakpoints (`360, 390, 768, 1024, 1440, 1920px`):
- **Phase 02:** Design System Showcase (`/design-system`, dev-only).
- **Phase 03:** `/features`, `/solutions/:segment`, `/pricing`, `/about`, `/contact`, `/faq`, `/legal/terms`, `/legal/privacy`, `/legal/refunds`.
- **Phase 04:** `/auth/verify-email`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/onboarding`, `/session-expired`, `/unauthorized`.
- **Phase 05 & 07:** `/app/organizations`, `/app/team`, `/app/settings`, `/app/notifications`.
- **Phase 06:** `/app/billing/plans`, `/app/billing/subscription`, `/app/billing/invoices`.
- **Phase 08:** `/app/tournaments`, `/app/tournaments/:id/settings`, `/app/tournaments/:id/staff`, `/app/tournaments/:id/rules`.
- **Phase 09 & 10:** `/app/tournaments/:id/registrations`, `/app/checkout/:orderId`, `/app/checkout/result`.
- **Phase 14:** `/umpire` (mobile umpire queue), `/court-display/:courtId` (full-screen TV display).
- **Phase 16:** `/t/:slug`, `/t/:slug/register`, `/t/:slug/draws`, `/t/:slug/schedule`, `/t/:slug/live`, `/t/:slug/results`, `/player/portal`, `/verify/:certCode`.
- **Phase 18:** `/admin`, `/admin/organizations`, `/admin/organizations/:id`, `/admin/plans`, `/admin/transactions`, `/admin/audit`, `/admin/health`.
