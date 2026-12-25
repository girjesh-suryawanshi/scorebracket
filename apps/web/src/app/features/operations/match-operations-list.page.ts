import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { CommandCenterDto, MatchOpsApiService, OpsMatchDto } from '../../core/operations/match-ops.service';
import { ScoringApiService } from '../../core/scoring/scoring.service';
import { TournamentApiService } from '../../core/tournaments/tournament.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosKpiCardComponent } from '../../shared/ui/tos-kpi-card.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';

@Component({
  selector: 'app-match-operations-list-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    AdminLayoutComponent,
    TosKpiCardComponent,
    TosStatusBadgeComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Match Operations List"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-7xl mx-auto space-y-5">
        @if (board(); as b) {
          <section class="rounded-2xl bg-gradient-to-r from-[#06182F] via-[#0B2D5B] to-[#0755FF] text-white p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p class="text-xs text-[#00DCE5] font-semibold">{{ b.tournamentName }} · Match Desk</p>
              <h1 class="text-2xl font-bold">Match Operations</h1>
            </div>
            <a [routerLink]="['/app/tournaments', b.tournamentId, 'operations']" class="rounded-lg bg-white text-[#06182F] px-3.5 py-2 text-xs font-bold">
              ← Command Center
            </a>
          </section>

          <section class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <app-tos-kpi-card label="Total Matches" [value]="b.totalMatches" tone="blue"><span kpiIcon>🏸</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Queued" [value]="b.queuedCount" tone="purple"><span kpiIcon>⏳</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Called" [value]="b.calledCount" tone="amber"><span kpiIcon>📣</span></app-tos-kpi-card>
            <app-tos-kpi-card label="In Progress" [value]="b.liveCount" tone="cyan"><span kpiIcon>▶</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Completed" [value]="b.completedCount" tone="green"><span kpiIcon>✓</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Incidents" [value]="b.incidentCount" tone="red"><span kpiIcon>⚠</span></app-tos-kpi-card>
          </section>

          <div class="grid gap-4 lg:grid-cols-12 items-start">
            <section class="min-w-0 lg:col-span-8 tos-card p-5 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="search"
                  [(ngModel)]="query"
                  placeholder="Search match ID, player, or category..."
                  class="rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-xs w-64"
                />
                <select [(ngModel)]="categoryFilter" class="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-semibold">
                  <option value="">All Categories</option>
                  @for (code of categories(); track code) {
                    <option [value]="code">{{ code }}</option>
                  }
                </select>
              </div>

              <div class="overflow-x-auto">
                <table class="w-full text-left text-xs">
                  <thead>
                    <tr class="border-b border-[#E2E8F0] text-[#64748B]">
                      <th class="py-2 pr-3">Match</th>
                      <th class="py-2 pr-3">Category</th>
                      <th class="py-2 pr-3">Players</th>
                      <th class="py-2 pr-3">Court</th>
                      <th class="py-2 pr-3">State</th>
                      <th class="py-2">Score</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-[#F1F5F9]">
                    @for (m of filteredMatches(); track m.matchId) {
                      <tr
                        class="cursor-pointer hover:bg-[#F8FAFC]"
                        [class.bg-blue-50]="selected()?.matchId === m.matchId"
                        (click)="selected.set(m)"
                      >
                        <td class="py-2.5 pr-3 font-bold">{{ m.matchCode }}</td>
                        <td class="py-2.5 pr-3">{{ m.categoryCode }} · {{ m.roundName }}</td>
                        <td class="py-2.5 pr-3">{{ m.player1Name }} vs {{ m.player2Name }}</td>
                        <td class="py-2.5 pr-3">{{ m.courtName || '—' }}</td>
                        <td class="py-2.5 pr-3"><app-tos-status-badge [label]="m.opsState" [tone]="m.opsState === 'COMPLETED' ? 'success' : 'info'" /></td>
                        <td class="py-2.5 font-mono">{{ m.scoreSummary || '—' }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </section>

            <!-- Right: Selected Match Inspector matching 025-match-operations-list.png -->
            <aside class="min-w-0 lg:col-span-4 tos-card p-5 space-y-4">
              @if (selected(); as sm) {
                <div class="flex items-center justify-between">
                  <div>
                    <h2 class="text-base font-bold text-[#0F172A]">Match {{ sm.matchCode }}</h2>
                    <p class="text-xs text-[#64748B]">{{ sm.categoryName }} · {{ sm.roundName }}</p>
                  </div>
                  <app-tos-status-badge [label]="sm.opsState" tone="info" />
                </div>
                <div class="grid grid-cols-2 gap-2 text-center">
                  <div class="rounded-lg bg-blue-50 p-3">
                    <p class="text-xs font-bold text-[#0F172A]">{{ sm.player1Name }}</p>
                    <p class="text-[10px] text-[#64748B]">{{ sm.player1CheckedIn ? 'Checked in' : 'Pending' }}</p>
                  </div>
                  <div class="rounded-lg bg-purple-50 p-3">
                    <p class="text-xs font-bold text-[#0F172A]">{{ sm.player2Name }}</p>
                    <p class="text-[10px] text-[#64748B]">{{ sm.player2CheckedIn ? 'Checked in' : 'Pending' }}</p>
                  </div>
                </div>
                <div class="text-xs space-y-1 text-[#334155]">
                  <p><span class="font-semibold">Court:</span> {{ sm.courtName || 'Unassigned' }}</p>
                  <p><span class="font-semibold">Umpire:</span> {{ sm.umpireName || 'Unassigned' }}</p>
                  <p><span class="font-semibold">Score:</span> {{ sm.scoreSummary || 'Not started' }}</p>
                </div>
                <div class="flex flex-col gap-2">
                  <a [routerLink]="['/app/tournaments', b.tournamentId, 'operations']" class="block text-center tos-btn-primary text-xs py-2">
                    Manage in Command Center
                  </a>
                  @if (auth.activeOrganization()?.id; as oid) {
                    <div class="grid grid-cols-2 gap-2">
                      <a [href]="scoringApi.getScoreSheetPdfUrl(oid, sm.matchId, 'BLANK')" download class="tos-btn-secondary justify-center text-xs py-2">
                        Blank Score Sheet
                      </a>
                      <a [href]="scoringApi.getScoreSheetPdfUrl(oid, sm.matchId, 'AUTO')" download class="tos-btn-secondary justify-center text-xs py-2">
                        ⬇ Score Sheet PDF
                      </a>
                    </div>
                  }
                </div>
              } @else {
                <p class="text-xs text-[#64748B]">Select a match row to inspect live details.</p>
              }
            </aside>
          </div>
        }
      </div>
    </app-admin-layout>
  `,
})
export class MatchOperationsListPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly opsApi = inject(MatchOpsApiService);
  protected readonly scoringApi = inject(ScoringApiService);
  private readonly tourneyApi = inject(TournamentApiService);
  private readonly route = inject(ActivatedRoute);

  protected readonly board = signal<CommandCenterDto | null>(null);
  protected readonly selected = signal<OpsMatchDto | null>(null);
  protected query = '';
  protected categoryFilter = '';

  protected readonly categories = computed(() =>
    Array.from(new Set((this.board()?.matches ?? []).map((m) => m.categoryCode))),
  );

  protected readonly filteredMatches = computed(() => {
    const q = this.query.trim().toLowerCase();
    return (this.board()?.matches ?? []).filter(
      (m) =>
        (!this.categoryFilter || m.categoryCode === this.categoryFilter) &&
        (!q ||
          m.matchCode.toLowerCase().includes(q) ||
          m.player1Name.toLowerCase().includes(q) ||
          m.player2Name.toLowerCase().includes(q) ||
          m.categoryCode.toLowerCase().includes(q)),
    );
  });

  ngOnInit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.route.snapshot.paramMap.get('id');
    if (!orgId) return;
    if (tid) {
      this.loadBoard(orgId, tid);
    } else {
      this.tourneyApi.listTournaments(orgId).subscribe((list) => {
        if (list.length > 0) this.loadBoard(orgId, list[0].id);
      });
    }
  }

  private loadBoard(orgId: string, tid: string): void {
    this.opsApi.getCommandCenter(orgId, tid).subscribe((b) => {
      this.board.set(b);
      if (b.matches.length > 0) this.selected.set(b.matches[0]);
    });
  }
}
