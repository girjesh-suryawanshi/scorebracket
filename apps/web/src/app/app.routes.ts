import { Routes } from '@angular/router';
import { authGuard, guestGuard, platformAdminGuard } from './core/auth/auth.guards';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/marketing/landing.page').then((m) => m.LandingPage),
  },
  {
    path: 'features',
    loadComponent: () => import('./features/marketing/features.page').then((m) => m.FeaturesPage),
  },
  {
    path: 'solutions/:segment',
    loadComponent: () => import('./features/marketing/solutions.page').then((m) => m.SolutionsPage),
  },
  {
    path: 'pricing',
    loadComponent: () => import('./features/marketing/pricing.page').then((m) => m.PricingPage),
  },
  {
    path: 'about',
    loadComponent: () => import('./features/marketing/about.page').then((m) => m.AboutPage),
  },
  {
    path: 'contact',
    loadComponent: () => import('./features/marketing/contact.page').then((m) => m.ContactPage),
  },
  {
    path: 'faq',
    loadComponent: () => import('./features/marketing/faq.page').then((m) => m.FaqPage),
  },
  {
    path: 'legal/terms',
    data: { legalKey: 'terms' },
    loadComponent: () => import('./features/marketing/legal.page').then((m) => m.LegalPage),
  },
  {
    path: 'legal/privacy',
    data: { legalKey: 'privacy' },
    loadComponent: () => import('./features/marketing/legal.page').then((m) => m.LegalPage),
  },
  {
    path: 'legal/refunds',
    data: { legalKey: 'refunds' },
    loadComponent: () => import('./features/marketing/legal.page').then((m) => m.LegalPage),
  },
  {
    path: 'auth/register',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register.page').then((m) => m.RegisterPage),
  },
  {
    path: 'auth/login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'auth/verify-email',
    loadComponent: () => import('./features/auth/verify-email.page').then((m) => m.VerifyEmailPage),
  },
  {
    path: 'auth/forgot-password',
    loadComponent: () =>
      import('./features/auth/forgot-password.page').then((m) => m.ForgotPasswordPage),
  },
  {
    path: 'auth/reset-password',
    loadComponent: () =>
      import('./features/auth/reset-password.page').then((m) => m.ResetPasswordPage),
  },
  {
    path: 'auth/onboarding',
    canActivate: [authGuard],
    loadComponent: () => import('./features/auth/onboarding.page').then((m) => m.OnboardingPage),
  },
  {
    path: 'session-expired',
    data: { mode: 'expired' },
    loadComponent: () => import('./features/auth/auth-status.page').then((m) => m.AuthStatusPage),
  },
  {
    path: 'unauthorized',
    data: { mode: 'unauthorized' },
    loadComponent: () => import('./features/auth/auth-status.page').then((m) => m.AuthStatusPage),
  },
  {
    path: 'app/dashboard',
    canActivate: [authGuard],
    loadComponent: () => import('./features/org/org-dashboard.page').then((m) => m.OrgDashboardPage),
  },
  {
    path: 'app/organizations',
    canActivate: [authGuard],
    loadComponent: () => import('./features/org/organizations.page').then((m) => m.OrganizationsPage),
  },
  {
    path: 'app/team',
    canActivate: [authGuard],
    loadComponent: () => import('./features/org/team-roles.page').then((m) => m.TeamRolesPage),
  },
  {
    path: 'app/settings',
    canActivate: [authGuard],
    loadComponent: () => import('./features/org/org-settings.page').then((m) => m.OrgSettingsPage),
  },
  {
    path: 'app/notifications',
    canActivate: [authGuard],
    loadComponent: () => import('./features/org/org-notifications.page').then((m) => m.OrgNotificationsPage),
  },
  {
    path: 'app/tournaments',
    canActivate: [authGuard],
    loadComponent: () => import('./features/tournaments/tournament-list.page').then((m) => m.TournamentListPage),
  },
  {
    path: 'app/tournaments/new',
    canActivate: [authGuard],
    loadComponent: () => import('./features/tournaments/tournament-wizard.page').then((m) => m.TournamentWizardPage),
  },
  {
    path: 'app/tournaments/:id/wizard',
    canActivate: [authGuard],
    loadComponent: () => import('./features/tournaments/tournament-wizard.page').then((m) => m.TournamentWizardPage),
  },
  {
    path: 'app/tournaments/:id/overview',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/tournaments/tournament-overview.page').then((m) => m.TournamentOverviewPage),
  },
  {
    path: 'app/tournaments/:id/categories',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/tournaments/tournament-categories.page').then((m) => m.TournamentCategoriesPage),
  },
  {
    path: 'app/tournaments/:id/staff',
    canActivate: [authGuard],
    data: { mode: 'staff' },
    loadComponent: () =>
      import('./features/tournaments/tournament-staff-rules.page').then((m) => m.TournamentStaffRulesPage),
  },
  {
    path: 'app/tournaments/:id/rules',
    canActivate: [authGuard],
    data: { mode: 'rules' },
    loadComponent: () =>
      import('./features/tournaments/tournament-staff-rules.page').then((m) => m.TournamentStaffRulesPage),
  },
  {
    path: 'app/tournaments/:id/registrations',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/registrations/tournament-registrations.page').then((m) => m.TournamentRegistrationsPage),
  },
  {
    path: 'app/tournaments/:id/check-in',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/registrations/tournament-checkin-dashboard.page').then(
        (m) => m.TournamentCheckInDashboardPage,
      ),
  },
  {
    path: 'app/tournaments/:id/form-builder',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/registrations/registration-form-builder.page').then(
        (m) => m.RegistrationFormBuilderPage,
      ),
  },
  {
    path: 'app/tournaments/:id/draws',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/draws/tournament-draws.page').then((m) => m.TournamentDrawsPage),
  },
  {
    path: 'app/tournaments/:id/scheduling',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/scheduling/tournament-scheduling.page').then((m) => m.TournamentSchedulingPage),
  },
  {
    path: 'app/tournaments/:id/operations',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/operations/match-command-center.page').then((m) => m.MatchCommandCenterPage),
  },
  {
    path: 'app/tournaments/:id/operations/matches',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/operations/match-operations-list.page').then((m) => m.MatchOperationsListPage),
  },
  {
    path: 'operations/matches',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/operations/match-operations-list.page').then((m) => m.MatchOperationsListPage),
  },
  {
    path: 'app/scoring',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/scoring/live-scoring-dashboard.page').then((m) => m.LiveScoringDashboardPage),
  },
  {
    path: 'app/scoring/:matchId',
    canActivate: [authGuard],
    data: { mode: 'scorer' },
    loadComponent: () =>
      import('./features/scoring/live-match-scorer.page').then((m) => m.LiveMatchScorerPage),
  },
  {
    path: 'umpire/matches/:matchId',
    canActivate: [authGuard],
    data: { mode: 'umpire' },
    loadComponent: () =>
      import('./features/scoring/live-match-scorer.page').then((m) => m.LiveMatchScorerPage),
  },
  {
    path: 'court-display/:courtId',
    canActivate: [authGuard],
    data: { mode: 'display' },
    loadComponent: () =>
      import('./features/scoring/live-match-scorer.page').then((m) => m.LiveMatchScorerPage),
  },
  {
    path: 'app/tournaments/:id/results',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/results/tournament-results.page').then((m) => m.TournamentResultsPage),
  },
  {
    path: 'app/tournaments/:id/certificates',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/certificates/certificates.page').then((m) => m.CertificatesPage),
  },
  {
    path: 'app/analytics',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/analytics/analytics-dashboard.page').then((m) => m.AnalyticsDashboardPage),
  },
  {
    path: 'app/tournaments/:id/analytics',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/analytics/analytics-dashboard.page').then((m) => m.AnalyticsDashboardPage),
  },
  {
    path: 'app/reports/new',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/analytics/generate-report.page').then((m) => m.GenerateReportPage),
  },
  {
    path: 'app/reports/:jobId',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/analytics/report-view.page').then((m) => m.ReportViewPage),
  },
  {
    path: 'admin',
    canActivate: [platformAdminGuard],
    loadComponent: () =>
      import('./features/platform-admin/platform-overview.page').then((m) => m.PlatformOverviewPage),
  },
  {
    path: 'admin/organizations',
    canActivate: [platformAdminGuard],
    loadComponent: () =>
      import('./features/platform-admin/platform-organizations.page').then((m) => m.PlatformOrganizationsPage),
  },
  {
    path: 'admin/organizations/:id',
    canActivate: [platformAdminGuard],
    loadComponent: () =>
      import('./features/platform-admin/platform-organization-detail.page').then(
        (m) => m.PlatformOrganizationDetailPage,
      ),
  },
  {
    path: 'admin/plans',
    canActivate: [platformAdminGuard],
    loadComponent: () =>
      import('./features/platform-admin/platform-plans.page').then((m) => m.PlatformPlansPage),
  },
  {
    path: 'admin/coupons',
    canActivate: [platformAdminGuard],
    loadComponent: () =>
      import('./features/platform-admin/platform-coupons.page').then((m) => m.PlatformCouponsPage),
  },
  {
    path: 'admin/transactions',
    canActivate: [platformAdminGuard],
    loadComponent: () =>
      import('./features/platform-admin/platform-transactions.page').then((m) => m.PlatformTransactionsPage),
  },
  {
    path: 'admin/audit',
    canActivate: [platformAdminGuard],
    loadComponent: () =>
      import('./features/platform-admin/platform-audit.page').then((m) => m.PlatformAuditPage),
  },
  {
    path: 'admin/health',
    canActivate: [platformAdminGuard],
    loadComponent: () =>
      import('./features/platform-admin/platform-health.page').then((m) => m.PlatformHealthPage),
  },
  {
    path: 'verify/:certCode',
    loadComponent: () =>
      import('./features/certificates/public-verify-certificate.page').then((m) => m.PublicVerifyCertificatePage),
  },
  {
    path: 'player/portal',
    loadComponent: () =>
      import('./features/public-portal/player-portal.page').then((m) => m.PlayerPortalPage),
  },
  {
    path: 't/:slug',
    data: { section: 'home' },
    loadComponent: () =>
      import('./features/public-portal/public-tournament.page').then((m) => m.PublicTournamentPage),
  },
  {
    path: 't/:slug/register',
    data: { section: 'register' },
    loadComponent: () =>
      import('./features/public-portal/public-tournament.page').then((m) => m.PublicTournamentPage),
  },
  {
    path: 't/:slug/draws',
    data: { section: 'draws' },
    loadComponent: () =>
      import('./features/public-portal/public-tournament.page').then((m) => m.PublicTournamentPage),
  },
  {
    path: 't/:slug/schedule',
    data: { section: 'schedule' },
    loadComponent: () =>
      import('./features/public-portal/public-tournament.page').then((m) => m.PublicTournamentPage),
  },
  {
    path: 't/:slug/live',
    data: { section: 'live' },
    loadComponent: () =>
      import('./features/public-portal/public-tournament.page').then((m) => m.PublicTournamentPage),
  },
  {
    path: 't/:slug/results',
    data: { section: 'results' },
    loadComponent: () =>
      import('./features/public-portal/public-tournament.page').then((m) => m.PublicTournamentPage),
  },
  {
    path: 'tournaments/:slug',
    data: { section: 'home' },
    loadComponent: () =>
      import('./features/public-portal/public-tournament.page').then((m) => m.PublicTournamentPage),
  },
  {
    path: 'tournaments/:slug/register',
    data: { section: 'register' },
    loadComponent: () =>
      import('./features/public-portal/public-tournament.page').then((m) => m.PublicTournamentPage),
  },
  {
    path: 'tournaments/:slug/draws',
    data: { section: 'draws' },
    loadComponent: () =>
      import('./features/public-portal/public-tournament.page').then((m) => m.PublicTournamentPage),
  },
  {
    path: 'tournaments/:slug/schedule',
    data: { section: 'schedule' },
    loadComponent: () =>
      import('./features/public-portal/public-tournament.page').then((m) => m.PublicTournamentPage),
  },
  {
    path: 'tournaments/:slug/live',
    data: { section: 'live' },
    loadComponent: () =>
      import('./features/public-portal/public-tournament.page').then((m) => m.PublicTournamentPage),
  },
  {
    path: 'tournaments/:slug/results',
    data: { section: 'results' },
    loadComponent: () =>
      import('./features/public-portal/public-tournament.page').then((m) => m.PublicTournamentPage),
  },
  {
    path: 'p/register/:token',
    loadComponent: () =>
      import('./features/public-portal/public-tokenized-register.page').then(
        (m) => m.PublicTokenizedRegisterPage,
      ),
  },
  {
    path: 'p/check-in/:token',
    loadComponent: () =>
      import('./features/public-portal/public-qr-checkin.page').then(
        (m) => m.PublicQrCheckInPage,
      ),
  },
  {
    path: 'p/live/:token',
    loadComponent: () =>
      import('./features/public-portal/public-live-scoring.page').then(
        (m) => m.PublicLiveScoringPage,
      ),
  },
  {
    path: 'p/live/:token/tv',
    data: { displayMode: 'tv' },
    loadComponent: () =>
      import('./features/public-portal/public-live-tv-overlay.page').then(
        (m) => m.PublicLiveTvOverlayPage,
      ),
  },
  {
    path: 'p/live/:token/overlay',
    data: { displayMode: 'overlay' },
    loadComponent: () =>
      import('./features/public-portal/public-live-tv-overlay.page').then(
        (m) => m.PublicLiveTvOverlayPage,
      ),
  },
  {
    path: 'tournaments',
    data: { directoryTab: 'tournaments' },
    loadComponent: () =>
      import('./features/public-portal/public-tournaments-directory.page').then(
        (m) => m.PublicTournamentsDirectoryPage,
      ),
  },
  {
    path: 'rankings',
    data: { directoryTab: 'rankings' },
    loadComponent: () =>
      import('./features/public-portal/public-tournaments-directory.page').then(
        (m) => m.PublicTournamentsDirectoryPage,
      ),
  },
  {
    path: 'app/venues',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/scheduling/venues-courts.page').then((m) => m.VenuesCourtsPage),
  },
  {
    path: 'app/venues/:venueId',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/scheduling/venues-courts.page').then((m) => m.VenuesCourtsPage),
  },
  {
    path: 'app/players',
    canActivate: [authGuard],
    loadComponent: () => import('./features/players/players-directory.page').then((m) => m.PlayersDirectoryPage),
  },
  {
    path: 'app/players/:playerId',
    canActivate: [authGuard],
    loadComponent: () => import('./features/players/player-profile.page').then((m) => m.PlayerProfilePage),
  },
  {
    path: 'app/payments',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/payments/payments-dashboard.page').then((m) => m.PaymentsDashboardPage),
  },
  {
    path: 'app/checkout/result',
    canActivate: [authGuard],
    loadComponent: () => import('./features/payments/checkout.page').then((m) => m.CheckoutPage),
  },
  {
    path: 'app/checkout/:orderId',
    canActivate: [authGuard],
    loadComponent: () => import('./features/payments/checkout.page').then((m) => m.CheckoutPage),
  },
  {
    path: 'app/billing/plans',
    canActivate: [authGuard],
    loadComponent: () => import('./features/billing/billing-plans.page').then((m) => m.BillingPlansPage),
  },
  {
    path: 'app/billing/subscription',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/billing/subscription-overview.page').then((m) => m.SubscriptionOverviewPage),
  },
  {
    path: 'app/billing/invoices',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/billing/billing-invoices.page').then((m) => m.BillingInvoicesPage),
  },
  {
    path: 'foundation',
    loadComponent: () => import('./features/foundation/foundation.page').then((m) => m.FoundationPage),
  },
  {
    path: 'design-system',
    loadComponent: () =>
      import('./features/design-system/design-system.page').then((m) => m.DesignSystemPage),
  },
];
