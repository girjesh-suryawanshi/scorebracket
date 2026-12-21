import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { EChartsCoreOption } from 'echarts/core';
import { AuthService } from '../../core/auth/auth.service';
import { DashboardSummaryDto, OrganizationAdminService } from '../../core/org/organization-admin.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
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
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
      [unreadCount]="summary()?.unreadNotifications ?? 0"
    >
      <div class="max-w-7xl mx-auto space-y-5">
        @if (!auth.user()?.emailVerified) {
          <div class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
            <span class="text-amber-900 font-medium">Verify your work email to unlock outbound invitations and billing notices.</span>
            <a routerLink="/auth/verify-email" class="tos-btn-secondary">Verify Email</a>
          </div>
        }

        <!-- Row 1: Hero Banner (Left) + Workspace Shortcuts (Right) matching 024-organization-dashboard.png -->
        <div class="grid gap-4 lg:grid-cols-12">
          <section
            class="min-w-0 lg:col-span-8 rounded-2xl bg-gradient-to-br from-[#06182F] via-[#0B2D5B] to-[#0755FF] text-white p-6 sm:p-7 flex flex-col justify-between gap-5 shadow-sm"
          >
            <div class="space-y-2 max-w-xl">
              <p class="text-xs font-semibold uppercase tracking-wider text-[#00DCE5]">
                {{ summary()?.organization?.orgType ?? auth.activeOrganization()?.orgType }} · {{ summary()?.organization?.timezone ?? auth.activeOrganization()?.timezone }}
              </p>
              <h1 class="text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight">
                Organize Badminton Tournaments
                <span class="text-[#00DCE5]">From Registration to Results</span>
              </h1>
              <p class="text-sm text-slate-200">
                Create, manage, score and publish tournaments effortlessly in one multi-tenant workspace.
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-3">
              <a
                routerLink="/app/tournaments/new"
                class="inline-flex items-center gap-2 rounded-lg bg-[#10B981] hover:bg-[#059669] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors"
              >
                + Create Tournament
              </a>
              <a
                routerLink="/app/tournaments"
                class="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
              >
                View My Tournaments
              </a>
            </div>
          </section>

          <section class="min-w-0 lg:col-span-4 tos-card p-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5">
            @for (tile of workspaceTiles; track tile.label) {
              @if (tile.route && !tile.soon) {
                <a
                  [routerLink]="tile.route"
                  class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#0755FF] hover:bg-[#EFF6FF]/60 p-3 flex flex-col items-center justify-center text-center gap-1.5 transition-colors"
                >
                  <span class="text-lg" aria-hidden="true">{{ tile.icon }}</span>
                  <span class="text-xs font-semibold text-[#0F172A]">{{ tile.label }}</span>
                </a>
              } @else {
                <div
                  class="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC]/60 p-3 flex flex-col items-center justify-center text-center gap-1 opacity-70"
                >
                  <span class="text-base" aria-hidden="true">{{ tile.icon }}</span>
                  <span class="text-xs font-medium text-[#64748B]">{{ tile.label }}</span>
                  <span class="text-[10px] font-semibold uppercase tracking-wide text-[#94A3B8]">{{ tile.soon }}</span>
                </div>
              }
            }
          </section>
        </div>

        <!-- Row 2: Live DB KPI Strip -->
        <section class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <app-tos-kpi-card
            label="Active Tournaments"
            [value]="kpis().activeTournaments"
            [hint]="kpis().activeTournaments === 0 ? 'Ready for Ph 08' : 'Live & upcoming'"
            tone="blue"
          >
            <span kpiIcon>🏆</span>
          </app-tos-kpi-card>
          <app-tos-kpi-card
            label="Total Registrations"
            [value]="kpis().totalRegistrations"
            hint="DB computed"
            tone="green"
          >
            <span kpiIcon>📋</span>
          </app-tos-kpi-card>
          <app-tos-kpi-card
            label="Players"
            [value]="kpis().players"
            hint="Unique athletes"
            tone="purple"
          >
            <span kpiIcon>🏸</span>
          </app-tos-kpi-card>
          <app-tos-kpi-card
            label="Categories"
            [value]="kpis().categories"
            hint="Events"
            tone="amber"
          >
            <span kpiIcon>🎯</span>
          </app-tos-kpi-card>
          <app-tos-kpi-card
            label="Courts"
            [value]="kpis().courts"
            [hint]="kpis().venues + ' Venues'"
            tone="cyan"
          >
            <span kpiIcon>🏟</span>
          </app-tos-kpi-card>
          <app-tos-kpi-card
            label="Team Members"
            [value]="kpis().teamMembers"
            [hint]="kpis().pendingInvitations + ' pending'"
            tone="green"
          >
            <span kpiIcon>👥</span>
          </app-tos-kpi-card>
        </section>

        <!-- Row 3: Tournaments, Live Matches, Quick Actions + Subscription Usage -->
        <div class="grid gap-4 lg:grid-cols-12">
          <section class="min-w-0 lg:col-span-5 tos-card p-5 space-y-4">
            <div class="flex items-center justify-between">
              <h2 class="text-base font-bold text-[#0F172A]">Ongoing Tournaments</h2>
              <span class="text-xs font-semibold text-[#64748B]">DB Live Count: {{ kpis().activeTournaments }}</span>
            </div>
            <app-tos-state-panel
              variant="empty"
              title="No active tournaments yet"
              description="Tournament creation, lifecycle publishing, and badminton rule presets activate in Phase 08."
            />
          </section>

          <section class="min-w-0 lg:col-span-4 tos-card p-5 space-y-4">
            <div class="flex items-center justify-between">
              <h2 class="text-base font-bold text-[#0F172A] flex items-center gap-2">
                <span class="h-2 w-2 rounded-full bg-[#EF4444]"></span>
                Live Matches ({{ kpis().liveMatches }})
              </h2>
              <span class="text-xs text-[#64748B]">Completed: {{ kpis().completedMatches }}</span>
            </div>
            <app-tos-state-panel
              variant="empty"
              title="No matches currently live"
              description="Court assignments and BWF rally scoring appear here when matches enter live court status."
            />
          </section>

          <section class="min-w-0 lg:col-span-3 space-y-4">
            <div class="tos-card p-5 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <h2 class="text-base font-bold text-[#0F172A]">Subscription &amp; Usage</h2>
                <app-tos-status-badge
                  [label]="summary()?.subscription?.status ?? 'NONE'"
                  [tone]="summary()?.subscription?.status === 'ACTIVE' || summary()?.subscription?.status === 'TRIAL' ? 'success' : 'neutral'"
                />
              </div>

              @if (summary()?.subscription; as sub) {
                <p class="text-xs font-semibold text-[#0755FF]">{{ sub.plan.name }}</p>
                <p class="text-[11px] text-[#64748B]">Period ends: {{ sub.currentPeriodEnd.slice(0, 10) }}</p>
                <div class="space-y-2.5 pt-1">
                  @for (u of sub.usage; track u.metricKey) {
                    <div class="space-y-1">
                      <div class="flex justify-between text-xs">
                        <span class="text-[#334155] font-medium">{{ u.metricKey }}</span>
                        <span class="font-semibold text-[#0F172A] tabular-nums">
                          {{ u.currentValue }} / {{ u.limitValue ?? '∞' }}
                        </span>
                      </div>
                      <div class="h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
                        <div
                          class="h-full rounded-full bg-[#10B981]"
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

        <!-- Row 4: Activity Trend Chart + Audit Activity Feed -->
        <div class="grid gap-4 lg:grid-cols-12">
          <section class="min-w-0 lg:col-span-6 tos-card p-5 space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="text-base font-bold text-[#0F172A]">Workspace Activity Overview (7 Days)</h2>
              <span class="text-xs text-[#64748B]">Real audit &amp; registration trend</span>
            </div>
            <app-tos-chart-wrapper [option]="chartOption()" [height]="240" />
          </section>

          <section class="min-w-0 lg:col-span-6 tos-card p-5 space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="text-base font-bold text-[#0F172A]">Recent Organization Activity</h2>
              <a routerLink="/app/notifications" class="text-xs font-semibold text-[#0755FF] hover:underline">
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
                      <p class="font-semibold text-[#0F172A] truncate">{{ item.action }}</p>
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
      </div>
    </app-admin-layout>
  `,
})
export class OrgDashboardPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly orgAdmin = inject(OrganizationAdminService);
  protected readonly Math = Math;

  protected readonly summary = signal<DashboardSummaryDto | null>(null);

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

  protected readonly workspaceTiles = [
    { icon: '👥', label: 'Team & Roles', route: '/app/team', soon: '' },
    { icon: '🏢', label: 'Organizations', route: '/app/organizations', soon: '' },
    { icon: '💳', label: 'Subscription', route: '/app/billing/subscription', soon: '' },
    { icon: '🔔', label: 'Notifications', route: '/app/notifications', soon: '' },
    { icon: '🧾', label: 'Invoices', route: '/app/billing/invoices', soon: '' },
    { icon: '⚙', label: 'Settings', route: '/app/settings', soon: '' },
    { icon: '🏆', label: 'Tournaments', route: '/app/tournaments', soon: '' },
    { icon: '📅', label: 'Scheduling', route: '', soon: 'Phase 12' },
  ];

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
          color: '#0755FF',
          data: points.map((p) => p.events),
        },
        {
          name: 'Registrations',
          type: 'line',
          smooth: true,
          color: '#10B981',
          data: points.map((p) => p.registrations),
        },
      ],
    };
  });

  ngOnInit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) {
      return;
    }
    this.orgAdmin.getDashboard(orgId).subscribe({
      next: (data) => this.summary.set(data),
    });
  }
}
