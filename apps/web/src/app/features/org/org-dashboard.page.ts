import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { EChartsCoreOption } from 'echarts/core';
import { AuthService } from '../../core/auth/auth.service';
import { DashboardSummaryDto, OrganizationAdminService } from '../../core/org/organization-admin.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { MaBreadcrumbsComponent } from '../../shared/ui/ma-breadcrumbs.component';
import { MaSportBadgeComponent } from '../../shared/ui/ma-sport-badge.component';
import { TosChartWrapperComponent } from '../../shared/ui/tos-chart-wrapper.component';
import { TosKpiCardComponent } from '../../shared/ui/tos-kpi-card.component';
import { TosStatePanelComponent } from '../../shared/ui/tos-state-panel.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';

@Component({
  selector: 'app-org-dashboard-page',
  standalone: true,
  imports: [
    RouterLink,
    AdminLayoutComponent,
    MaBreadcrumbsComponent,
    MaSportBadgeComponent,
    TosKpiCardComponent,
    TosStatusBadgeComponent,
    TosChartWrapperComponent,
    TosStatePanelComponent,
  ],
  template: `
    <app-admin-layout
      [headerTitle]="'Welcome back, ' + (auth.user()?.fullName ?? 'Organizer')"
      [orgName]="summary()?.organization?.name ?? auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'MA').slice(0, 2).toUpperCase()"
      [unreadCount]="summary()?.unreadNotifications ?? 0"
    >
      <div class="max-w-7xl mx-auto space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <app-ma-breadcrumbs [items]="[{ label: 'Dashboard' }]" />
          <app-ma-sport-badge variant="light" [showTagline]="true" />
        </div>

        @if (!auth.user()?.emailVerified) {
          <div class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
            <span class="text-amber-900 font-medium">Verify your work email to unlock outbound invitations and billing notices.</span>
            <a routerLink="/auth/verify-email" class="tos-btn-secondary">Verify Email</a>
          </div>
        }

        @if (loading()) {
          <app-tos-state-panel kind="loading" title="Loading workspace insights..." />
        } @else {
          <!-- Row 1: Hero Banner & Quick Actions -->
          <div class="grid gap-4 lg:grid-cols-12">
            <section
              class="relative overflow-hidden min-w-0 lg:col-span-8 rounded-2xl bg-[#06183A] text-white p-6 sm:p-7 flex flex-col justify-between gap-5 shadow-md ma-animate-enter"
            >
              <img
                src="/images/dashboard-arena-banner.webp"
                width="1600"
                height="520"
                alt=""
                aria-hidden="true"
                class="pointer-events-none absolute inset-y-0 right-0 h-full w-full sm:w-3/4 object-cover object-right opacity-90"
              />
              <div
                aria-hidden="true"
                class="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06183A] via-[#06183A]/85 to-transparent"
              ></div>
              <div class="relative z-10 space-y-2 max-w-2xl">
                <p class="text-xs font-semibold uppercase tracking-wider text-[#5EEAD4]">
                  {{ summary()?.organization?.orgType ?? auth.activeOrganization()?.orgType }} ·
                  {{ summary()?.organization?.timezone ?? auth.activeOrganization()?.timezone }}
                </p>
                <h1 class="text-2xl sm:text-3xl font-black leading-tight tracking-tight">
                  Command Center for <span class="text-[#14B8A6]">Badminton Tournaments</span>
                </h1>

                @if (primaryTournament(); as pt) {
                  <div class="mt-2 rounded-xl bg-white/10 border border-white/15 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div class="min-w-0">
                      <p class="text-[11px] uppercase tracking-wider font-bold text-[#5EEAD4]">
                        Recommended Next Action · {{ pt.name }} ({{ pt.completionPercent }}%)
                      </p>
                      <p class="text-sm font-semibold text-white truncate">{{ pt.nextActionLabel }}</p>
                    </div>
                    <a
                      [routerLink]="pt.nextActionRoute"
                      class="rounded-lg bg-[#14B8A6] hover:bg-teal-400 text-[#0B1626] font-extrabold text-xs px-4 py-2 transition-colors shrink-0"
                    >
                      Continue →
                    </a>
                  </div>
                } @else {
                  <p class="text-sm text-slate-200">
                    Launch your first badminton championship using the guided 8-step setup wizard — forms, QR check-in, and brackets included.
                  </p>
                }
              </div>

              <div class="relative z-10 flex flex-wrap items-center gap-3">
                <a routerLink="/app/tournaments/new" class="rounded-[10px] bg-[#16A34A] hover:bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors">
                  + Create Tournament
                </a>
                <a routerLink="/app/players" class="rounded-[10px] border border-white/30 bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-semibold text-white transition-colors">
                  + Add Player
                </a>
                <a routerLink="/app/scoring" class="rounded-[10px] border border-white/30 bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-semibold text-white transition-colors">
                  Open Live Scoring
                </a>
              </div>
            </section>

            <!-- Quick Actions Grid (Zero legacy stubs) -->
            <section class="min-w-0 lg:col-span-4 tos-card p-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5">
              @for (tile of workspaceTiles(); track tile.label) {
                <a
                  [routerLink]="tile.route"
                  class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#2563EB] hover:bg-[#EFF6FF]/60 p-3 flex flex-col items-center justify-center text-center gap-1.5 transition-colors"
                >
                  <span class="text-lg" aria-hidden="true">{{ tile.icon }}</span>
                  <span class="text-xs font-semibold text-[#172033]">{{ tile.label }}</span>
                </a>
              }
            </section>
          </div>

          <!-- Row 2: Live DB KPI Strip -->
          <section class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <app-tos-kpi-card
              label="Total Tournaments"
              [value]="kpis().activeTournaments"
              [hint]="insights().liveTournaments + ' live · ' + insights().upcomingTournaments + ' upcoming'"
              tone="blue"
            >
              <span kpiIcon>🏆</span>
            </app-tos-kpi-card>
            <app-tos-kpi-card
              label="Registered Players"
              [value]="kpis().players"
              [hint]="kpis().totalRegistrations + ' entries'"
              tone="purple"
            >
              <span kpiIcon>🏸</span>
            </app-tos-kpi-card>
            <app-tos-kpi-card
              label="Pending Approvals"
              [value]="insights().pendingRegistrations"
              hint="Review queue"
              [tone]="insights().pendingRegistrations > 0 ? 'amber' : 'green'"
            >
              <span kpiIcon>⏳</span>
            </app-tos-kpi-card>
            <app-tos-kpi-card
              label="Matches Completed"
              [value]="kpis().completedMatches"
              [hint]="insights().remainingMatches + ' remaining'"
              tone="green"
            >
              <span kpiIcon>✓</span>
            </app-tos-kpi-card>
            <app-tos-kpi-card
              label="Active Courts"
              [value]="insights().activeCourts"
              [hint]="kpis().venues + ' venues'"
              tone="cyan"
            >
              <span kpiIcon>🏟</span>
            </app-tos-kpi-card>
            <app-tos-kpi-card
              label="Today's Matches"
              [value]="insights().todaysMatches"
              [hint]="kpis().liveMatches + ' live now'"
              [tone]="kpis().liveMatches > 0 ? 'red' : 'blue'"
            >
              <span kpiIcon>📡</span>
            </app-tos-kpi-card>
          </section>

          <!-- Row 3: Tournament Progress Cards, Live Scoreboard & Subscription Usage -->
          <div class="grid gap-4 lg:grid-cols-12">
            <!-- Tournaments Progress -->
            <section class="min-w-0 lg:col-span-5 tos-card p-5 space-y-4">
              <div class="flex items-center justify-between">
                <h2 class="text-base font-bold text-[#14243A]">Tournaments &amp; Next Actions</h2>
                <a routerLink="/app/tournaments" class="text-xs font-semibold text-[#2563EB] hover:underline">
                  All ({{ tournaments().length }}) →
                </a>
              </div>
              @if (tournaments().length === 0) {
                <app-tos-state-panel
                  kind="empty"
                  title="No tournaments created yet"
                  description="Use the guided 8-step wizard to launch your first badminton event."
                  actionLabel="+ Create Tournament"
                  (action)="goCreate()"
                />
              } @else {
                <div class="space-y-3">
                  @for (t of tournaments().slice(0, 4); track t.id) {
                    <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5">
                      <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                          <a [routerLink]="['/app/tournaments', t.id, 'overview']" class="text-sm font-bold text-[#14243A] hover:text-[#2563EB] truncate block">
                            {{ t.name }}
                          </a>
                          <p class="text-[11px] text-[#64748B]">
                            {{ t.categoryCount }} categories · {{ t.registeredCount }} players · {{ t.completedMatchesCount }}/{{ t.matchesCount }} matches
                          </p>
                        </div>
                        <app-tos-status-badge
                          [label]="t.currentStageLabel"
                          [tone]="t.status === 'IN_PROGRESS' ? 'live' : t.status === 'REGISTRATION_OPEN' || t.status === 'COMPLETED' ? 'success' : 'info'"
                        />
                      </div>
                      <div class="space-y-1">
                        <div class="flex items-center justify-between text-[11px]">
                          <span class="font-medium text-[#475569]">Next: {{ t.nextActionLabel }}</span>
                          <span class="font-bold text-[#14243A] tabular-nums">{{ t.completionPercent }}%</span>
                        </div>
                        <div class="h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                          <div class="h-full rounded-full bg-[#2563EB] transition-all duration-300" [style.width.%]="t.completionPercent"></div>
                        </div>
                      </div>
                      <div class="flex flex-wrap gap-2 text-[11px] font-semibold">
                        <a [routerLink]="t.nextActionRoute" class="text-[#2563EB] hover:underline">Go to Step →</a>
                        <a [routerLink]="['/app/tournaments', t.id, 'registrations']" class="text-[#64748B] hover:text-[#172033]">Registrations</a>
                        <a [routerLink]="['/app/tournaments', t.id, 'draws']" class="text-[#64748B] hover:text-[#172033]">Draws</a>
                        <a [routerLink]="['/app/tournaments', t.id, 'certificates']" class="text-[#64748B] hover:text-[#172033]">Certificates</a>
                      </div>
                    </div>
                  }
                </div>
              }
            </section>

            <!-- Live Match Scoreboard & Upcoming Schedule -->
            <section class="min-w-0 lg:col-span-4 tos-card p-5 space-y-4">
              <div class="flex items-center justify-between">
                <h2 class="text-base font-bold text-[#14243A] flex items-center gap-2">
                  <span class="h-2 w-2 rounded-full bg-[#DC2626] animate-pulse"></span>
                  Live &amp; Upcoming Matches
                </h2>
                <a routerLink="/app/scoring" class="text-xs font-semibold text-[#2563EB] hover:underline">Scorer Desk →</a>
              </div>

              @if (liveMatchFeed().length > 0) {
                <div class="space-y-2.5">
                  @for (m of liveMatchFeed(); track m.matchId) {
                    <a
                      [routerLink]="['/app/scoring', m.matchId]"
                      class="block rounded-xl border border-red-200 bg-red-50/40 hover:border-red-300 p-3 space-y-1 transition-colors"
                    >
                      <div class="flex items-center justify-between text-[11px]">
                        <span class="font-bold text-[#DC2626]">{{ m.matchCode }} · {{ m.courtName || 'Court Assigned' }}</span>
                        <app-tos-status-badge [label]="m.status" tone="live" />
                      </div>
                      <p class="text-xs font-bold text-[#172033] truncate">{{ m.player1Name }} vs {{ m.player2Name }}</p>
                      <p class="text-[11px] font-mono text-[#475569]">{{ m.scoreSummary || m.categoryName }}</p>
                    </a>
                  }
                </div>
              }

              @if (upcomingMatches().length > 0) {
                <div class="space-y-2 pt-1">
                  <p class="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Next on Court</p>
                  @for (um of upcomingMatches().slice(0, 3); track um.matchId) {
                    <div class="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs">
                      <div class="flex justify-between font-semibold text-[#172033]">
                        <span>{{ um.matchCode }} · {{ um.courtName }}</span>
                        <span class="text-[#2563EB]">{{ um.scheduledStart ? um.scheduledStart.slice(11, 16) + ' UTC' : 'Queued' }}</span>
                      </div>
                      <p class="text-[11px] text-[#64748B] truncate">{{ um.player1Name }} vs {{ um.player2Name }}</p>
                    </div>
                  }
                </div>
              }

              @if (liveMatchFeed().length === 0 && upcomingMatches().length === 0) {
                <app-tos-state-panel
                  kind="empty"
                  title="No live or scheduled court matches yet"
                  description="Once draws are generated and courts are scheduled, live rallies and upcoming matches appear here automatically."
                />
              }
            </section>

            <!-- Subscription & Usage -->
            <section class="min-w-0 lg:col-span-3 space-y-4">
              <div class="tos-card p-5 space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <h2 class="text-base font-bold text-[#14243A]">Subscription &amp; Usage</h2>
                  <app-tos-status-badge
                    [label]="summary()?.subscription?.status ?? 'NONE'"
                    [tone]="summary()?.subscription?.status === 'ACTIVE' || summary()?.subscription?.status === 'TRIAL' ? 'success' : 'neutral'"
                  />
                </div>

                @if (summary()?.subscription; as sub) {
                  <p class="text-xs font-semibold text-[#2563EB]">{{ sub.plan.name }}</p>
                  <p class="text-[11px] text-[#64748B]">Period ends: {{ sub.currentPeriodEnd.slice(0, 10) }}</p>
                  <div class="space-y-2.5 pt-1">
                    @for (u of sub.usage; track u.metricKey) {
                      <div class="space-y-1">
                        <div class="flex justify-between text-xs">
                          <span class="text-[#334155] font-medium">{{ u.metricKey }}</span>
                          <span class="font-semibold text-[#172033] tabular-nums">
                            {{ u.currentValue }} / {{ u.limitValue ?? '∞' }}
                          </span>
                        </div>
                        <div class="h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
                          <div
                            class="h-full rounded-full bg-[#16A34A]"
                            [style.width.%]="u.limitValue ? Math.min(100, (u.currentValue * 100) / u.limitValue) : 10"
                          ></div>
                        </div>
                      </div>
                    }
                  </div>
                  <a routerLink="/app/billing/subscription" class="tos-btn-secondary w-full justify-center mt-2">
                    Manage Subscription
                  </a>
                } @else {
                  <p class="text-xs text-[#64748B]">
                    No active plan selected yet. Activate a plan or trial to configure organization quotas.
                  </p>
                  <a routerLink="/app/billing/plans" class="tos-btn-primary w-full justify-center">
                    Select Plan
                  </a>
                }
              </div>
            </section>
          </div>

          <!-- Row 4: Activity Trend Chart + Recent Organization Activity -->
          <div class="grid gap-4 lg:grid-cols-12">
            <section class="min-w-0 lg:col-span-6 tos-card p-5 space-y-3">
              <div class="flex items-center justify-between">
                <h2 class="text-base font-bold text-[#14243A]">Workspace Activity Overview (7 Days)</h2>
                <span class="text-xs text-[#64748B]">Real audit &amp; registration trend</span>
              </div>
              <app-tos-chart-wrapper [option]="chartOption()" [height]="240" />
            </section>

            <section class="min-w-0 lg:col-span-6 tos-card p-5 space-y-3">
              <div class="flex items-center justify-between">
                <h2 class="text-base font-bold text-[#14243A]">Recent Organization Activity</h2>
                <a routerLink="/app/notifications" class="text-xs font-semibold text-[#2563EB] hover:underline">
                  Notifications ({{ summary()?.unreadNotifications ?? 0 }})
                </a>
              </div>
              @if ((summary()?.recentActivity?.length ?? 0) === 0) {
                <p class="text-sm text-[#64748B]">No recent audit actions recorded yet.</p>
              } @else {
                <ul class="divide-y divide-[#E2E8F0] max-h-60 overflow-y-auto">
                  @for (item of summary()?.recentActivity ?? []; track item.id) {
                    <li class="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div class="min-w-0">
                        <p class="font-semibold text-[#172033] truncate">{{ item.action }}</p>
                        <p class="text-[#64748B] truncate">{{ item.resourceType }} · {{ item.resourceId }}</p>
                      </div>
                      <span class="text-[11px] text-[#94A3B8] shrink-0 tabular-nums">
                        {{ item.createdAt.slice(0, 19).replace('T', ' ') }}
                      </span>
                    </li>
                  }
                </ul>
              }
            </section>
          </div>
        }
      </div>
    </app-admin-layout>
  `,
})
export class OrgDashboardPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly orgAdmin = inject(OrganizationAdminService);
  protected readonly Math = Math;

  protected readonly summary = signal<DashboardSummaryDto | null>(null);
  protected readonly loading = signal(true);

  protected readonly kpis = computed(() => {
    return (
      this.summary()?.kpis ?? {
        activeTournaments: 0,
        totalRegistrations: 0,
        players: 0,
        categories: 0,
        courts: 0,
        venues: 0,
        matches: 0,
        completedMatches: 0,
        liveMatches: 0,
        teamMembers: 0,
        pendingInvitations: 0,
      }
    );
  });

  protected readonly insights = computed(() => {
    return (
      this.summary()?.insights ?? {
        liveTournaments: 0,
        upcomingTournaments: 0,
        completedTournaments: 0,
        pendingRegistrations: 0,
        remainingMatches: 0,
        activeCourts: 0,
        todaysMatches: 0,
      }
    );
  });

  protected readonly tournaments = computed(() => this.summary()?.tournaments ?? []);
  protected readonly primaryTournament = computed(() => this.tournaments()[0] ?? null);
  protected readonly liveMatchFeed = computed(() => this.summary()?.liveMatchFeed ?? []);
  protected readonly upcomingMatches = computed(() => this.summary()?.upcomingMatches ?? []);

  protected readonly workspaceTiles = computed(() => {
    const pt = this.primaryTournament();
    return [
      { icon: '🏆', label: 'My Tournaments', route: '/app/tournaments' },
      { icon: '🏸', label: 'Players Directory', route: '/app/players' },
      { icon: '🏟', label: 'Venues & Courts', route: '/app/venues' },
      { icon: '🔀', label: pt ? 'Manage Draws' : 'New Tournament', route: pt ? `/app/tournaments/${pt.id}/draws` : '/app/tournaments/new' },
      { icon: '📅', label: pt ? 'Court Schedule' : 'Organization', route: pt ? `/app/tournaments/${pt.id}/scheduling` : '/app/organizations' },
      { icon: '📜', label: pt ? 'Certificates' : 'Payments', route: pt ? `/app/tournaments/${pt.id}/certificates` : '/app/payments' },
      { icon: '📈', label: 'Analytics', route: '/app/analytics' },
      { icon: '👥', label: 'Team & Roles', route: '/app/team' },
    ];
  });

  protected readonly chartOption = computed<EChartsCoreOption>(() => {
    const points = this.summary()?.activityTrend ?? [];
    return {
      tooltip: { trigger: 'axis' },
      legend: { data: ['Audit Events', 'Registrations'], bottom: 0 },
      grid: { top: 18, left: 36, right: 16, bottom: 48 },
      xAxis: { type: 'category', data: points.map((p) => p.dateLabel) },
      yAxis: { type: 'value', minInterval: 1 },
      series: [
        {
          name: 'Audit Events',
          type: 'line',
          smooth: true,
          color: '#2563EB',
          data: points.map((p) => p.events),
        },
        {
          name: 'Registrations',
          type: 'line',
          smooth: true,
          color: '#14B8A6',
          data: points.map((p) => p.registrations),
        },
      ],
    };
  });

  ngOnInit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) {
      this.loading.set(false);
      return;
    }
    this.orgAdmin.getDashboard(orgId).subscribe({
      next: (data) => {
        this.summary.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected goCreate(): void {
    window.location.href = '/app/tournaments/new';
  }
}
