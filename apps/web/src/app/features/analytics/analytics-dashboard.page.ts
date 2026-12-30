import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  AnalyticsDashboardDto,
  AnalyticsReportsApiService,
  ReportJobDto,
} from '../../core/analytics/analytics-reports.service';
import { AuthService } from '../../core/auth/auth.service';
import { TournamentApiService, TournamentSummaryDto } from '../../core/tournaments/tournament.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosChartWrapperComponent } from '../../shared/ui/tos-chart-wrapper.component';
import { TosKpiCardComponent } from '../../shared/ui/tos-kpi-card.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';

@Component({
  selector: 'app-analytics-dashboard-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    AdminLayoutComponent,
    TosKpiCardComponent,
    TosStatusBadgeComponent,
    TosChartWrapperComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Analytics & Reports"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-7xl mx-auto space-y-5">
        <!-- Hero Banner matching 007 / 020 -->
        <section class="rounded-2xl bg-gradient-to-r from-[#06182F] via-[#0B2D5B] to-[#0755FF] text-white p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p class="text-xs text-[#00DCE5] font-semibold">Traceable SQL Telemetry &amp; Export Pipeline</p>
            <h1 class="text-2xl font-bold">{{ analytics()?.scopeTitle ?? 'Analytics & Reports' }}</h1>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            @if (!routeTournamentId && tournaments().length > 0) {
              <select
                [(ngModel)]="selectedTournamentId"
                (ngModelChange)="loadData($event || undefined)"
                class="rounded-lg bg-white text-[#06182F] px-3 py-2 text-xs font-bold"
                aria-label="Scope Tournament"
              >
                <option value="">All Tournaments</option>
                @for (t of tournaments(); track t.id) {
                  <option [value]="t.id">{{ t.name }}</option>
                }
              </select>
            }
            <a [href]="summaryExportUrl('pdf')" class="rounded-lg bg-white/15 hover:bg-white/25 text-white px-3 py-2 text-xs font-semibold">
              Summary PDF
            </a>
            <a [href]="summaryExportUrl('xlsx')" class="rounded-lg bg-white/15 hover:bg-white/25 text-white px-3 py-2 text-xs font-semibold">
              Summary Excel
            </a>
            <a routerLink="/app/reports/new" class="rounded-lg bg-white text-[#06182F] hover:bg-slate-100 px-3.5 py-2 text-xs font-bold">
              + Generate Report
            </a>
          </div>
        </section>

        @if (analytics(); as a) {
          <!-- KPI Strip matching 020 -->
          <section class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <app-tos-kpi-card label="Registrations" [value]="a.totalRegistrations" tone="blue"><span kpiIcon>👥</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Total Matches" [value]="a.totalMatches" tone="purple"><span kpiIcon>🏸</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Completed" [value]="a.completedMatches" tone="green"><span kpiIcon>✓</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Completion Rate" [value]="a.completionRatePct + '%'" tone="cyan"><span kpiIcon>📊</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Certificates" [value]="a.certificatesIssued" tone="amber"><span kpiIcon>📜</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Collections" [value]="'₹' + (a.collectionMinor / 100)" tone="green"><span kpiIcon>₹</span></app-tos-kpi-card>
          </section>

          <!-- Charts Row matching 007 / 020 -->
          <div class="grid gap-4 lg:grid-cols-12">
            <section class="min-w-0 lg:col-span-6 tos-card p-5 space-y-2">
              <h2 class="text-base font-bold text-[#0F172A]">Registrations &amp; Matches by Category</h2>
              <app-tos-chart-wrapper [option]="categoryChartOption()" [height]="250" />
            </section>
            <section class="min-w-0 lg:col-span-6 tos-card p-5 space-y-2">
              <h2 class="text-base font-bold text-[#0F172A]">Match Status Distribution</h2>
              <app-tos-chart-wrapper [option]="statusChartOption()" [height]="250" />
            </section>
          </div>

          <div class="grid gap-4 lg:grid-cols-12">
            <!-- Top Players Table -->
            <section class="min-w-0 lg:col-span-6 tos-card p-5 space-y-3">
              <h2 class="text-base font-bold text-[#0F172A]">Top Players (By Match Wins)</h2>
              @if (a.topPlayers.length === 0) {
                <p class="text-xs text-[#64748B]">Compute or finalize category standings to populate win rates.</p>
              } @else {
                <div class="overflow-x-auto">
                  <table class="w-full text-left text-xs">
                    <thead>
                      <tr class="border-b border-[#E2E8F0] text-[#64748B]">
                        <th class="py-2 pr-3">Player</th>
                        <th class="py-2 pr-3">Played</th>
                        <th class="py-2 pr-3">Wins</th>
                        <th class="py-2">Win %</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-[#F1F5F9]">
                      @for (p of a.topPlayers; track p.participantName) {
                        <tr>
                          <td class="py-2 pr-3 font-bold">{{ p.participantName }}</td>
                          <td class="py-2 pr-3">{{ p.matchesPlayed }}</td>
                          <td class="py-2 pr-3 font-semibold text-emerald-700">{{ p.matchesWon }}</td>
                          <td class="py-2 font-mono">{{ p.winRatePct }}%</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </section>

            <!-- Recent Export Jobs matching 020 Reports card -->
            <section class="min-w-0 lg:col-span-6 tos-card p-5 space-y-3">
              <div class="flex items-center justify-between">
                <h2 class="text-base font-bold text-[#0F172A]">Recent Report Jobs ({{ jobs().length }})</h2>
                <a routerLink="/app/reports/new" class="text-xs font-semibold text-[#0755FF] hover:underline">+ New Report</a>
              </div>
              @if (jobs().length === 0) {
                <p class="text-xs text-[#64748B]">No reports queued yet.</p>
              } @else {
                <div class="divide-y divide-[#F1F5F9] text-xs">
                  @for (j of jobs().slice(0, 6); track j.id) {
                    <div class="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p class="font-bold text-[#0F172A]">{{ j.reportType }} ({{ j.format }})</p>
                        <p class="text-[11px] text-[#64748B]">{{ j.rowCount }} rows</p>
                      </div>
                      <div class="flex items-center gap-2">
                        <app-tos-status-badge [label]="j.status" [tone]="j.status === 'COMPLETED' ? 'success' : 'warning'" />
                        <a [routerLink]="['/app/reports', j.id]" class="text-[#0755FF] font-semibold hover:underline">View</a>
                      </div>
                    </div>
                  }
                </div>
              }
            </section>
          </div>
        }
      </div>
    </app-admin-layout>
  `,
})
export class AnalyticsDashboardPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(AnalyticsReportsApiService);
  private readonly tourneyApi = inject(TournamentApiService);
  private readonly route = inject(ActivatedRoute);

  protected readonly analytics = signal<AnalyticsDashboardDto | null>(null);
  protected readonly tournaments = signal<TournamentSummaryDto[]>([]);
  protected readonly jobs = signal<ReportJobDto[]>([]);
  protected routeTournamentId: string | null = null;
  protected selectedTournamentId = '';

  protected readonly categoryChartOption = computed(() => {
    const cats = this.analytics()?.categoryBreakdown ?? [];
    return {
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: cats.length ? cats.map((c) => c.code) : ['None'] },
      yAxis: { type: 'value' },
      series: [
        { name: 'Registrations', type: 'bar', data: cats.length ? cats.map((c) => c.registrations) : [0], itemStyle: { color: '#0755FF' } },
        { name: 'Matches', type: 'bar', data: cats.length ? cats.map((c) => c.matches) : [0], itemStyle: { color: '#00DCE5' } },
      ],
    };
  });

  protected readonly statusChartOption = computed(() => {
    const sts = this.analytics()?.matchStatusBreakdown ?? [];
    return {
      tooltip: { trigger: 'item' },
      series: [
        {
          type: 'pie',
          radius: ['45%', '72%'],
          data: sts.length ? sts.map((s) => ({ name: s.status, value: s.count })) : [{ name: 'No matches', value: 0 }],
        },
      ],
    };
  });

  ngOnInit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.routeTournamentId = this.route.snapshot.paramMap.get('id');
    this.tourneyApi.listTournaments(orgId).subscribe((ts) => this.tournaments.set(ts));
    this.loadData(this.routeTournamentId ?? undefined);
    this.api.listReportJobs(orgId).subscribe((js) => this.jobs.set(js));
  }

  protected loadData(tid?: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.api.getOrgAnalytics(orgId, tid).subscribe((a) => this.analytics.set(a));
  }

  protected summaryExportUrl(format: 'pdf' | 'xlsx' | 'csv'): string {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return '#';
    const tid = this.routeTournamentId || this.selectedTournamentId;
    const qs = tid ? `&tournamentId=${encodeURIComponent(tid)}` : '';
    return `/api/v1/organizations/${orgId}/reports/player-tournament-summary/export?format=${format}${qs}`;
  }
}
