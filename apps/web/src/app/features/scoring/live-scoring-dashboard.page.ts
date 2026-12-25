import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { LiveOverviewDto, ScoringApiService } from '../../core/scoring/scoring.service';
import { TournamentApiService, TournamentSummaryDto } from '../../core/tournaments/tournament.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { MaPlayerAvatarGroupComponent } from '../../shared/ui/ma-player-avatar-group.component';
import { PublicShareLinksCardComponent } from '../../shared/ui/public-share-links-card.component';
import { TosStatePanelComponent } from '../../shared/ui/tos-state-panel.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-live-scoring-dashboard-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    AdminLayoutComponent,
    TosStatusBadgeComponent,
    TosStatePanelComponent,
    PublicShareLinksCardComponent,
    MaPlayerAvatarGroupComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Live Scoring"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-7xl mx-auto space-y-5">
        <section class="relative overflow-hidden rounded-2xl bg-[#06182F] text-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-md">
          <img
            src="/images/card-live.webp"
            width="960"
            height="360"
            alt=""
            aria-hidden="true"
            class="pointer-events-none absolute inset-y-0 right-0 h-full w-full sm:w-2/3 object-cover object-center opacity-75"
          />
          <div
            aria-hidden="true"
            class="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06182F] via-[#06182F]/90 to-[#06182F]/40"
          ></div>
          <div class="relative z-10">
            <p class="text-xs text-[#22E3D1] font-semibold">BWF Rally Scoring · Real-Time Broadcast</p>
            <h1 class="text-2xl font-bold">Live Scoring Console</h1>
          </div>
          @if (tournaments().length > 0) {
            <select
              [(ngModel)]="selectedTournamentId"
              (ngModelChange)="loadOverview($event)"
              class="relative z-10 rounded-lg bg-white text-[#06182F] px-3 py-2 text-xs font-bold shadow-sm"
              aria-label="Select Tournament"
            >
              @for (t of tournaments(); track t.id) {
                <option [value]="t.id">{{ t.name }}</option>
              }
            </select>
          }
        </section>

        @if (selectedTournamentId && auth.activeOrganization()?.id) {
          <app-public-share-links-card
            [orgId]="auth.activeOrganization()!.id"
            [tournamentId]="selectedTournamentId"
            mode="LIVE_SCORING"
            title="Public Live Scoring Link &amp; QR Code"
          />
        }

        @if (overview(); as ov) {
          <div class="grid gap-4 lg:grid-cols-12 items-start">
            <section class="min-w-0 lg:col-span-6 tos-card p-5 space-y-3">
              <div class="flex items-center justify-between">
                <h2 class="text-base font-bold text-[#0F172A]">Active &amp; Completed Sessions ({{ ov.liveMatches.length }})</h2>
              </div>
              @if (ov.liveMatches.length === 0) {
                <p class="text-xs text-[#64748B]">No matches currently live. Start scoring a match from Ready Matches.</p>
              } @else {
                <div class="space-y-3">
                  @for (s of ov.liveMatches; track s.sessionId) {
                    <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2">
                      <div class="flex items-center justify-between">
                        <span class="text-xs font-bold text-[#0755FF]">{{ s.matchCode }} · {{ s.categoryCode }} ({{ s.roundName }})</span>
                        <app-tos-status-badge [label]="s.status" [tone]="s.status === 'IN_PROGRESS' ? 'live' : 'success'" />
                      </div>
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex items-center gap-2 min-w-0">
                          <app-ma-player-avatar-group [players]="s.side1Players ?? []" [fallbackName]="s.player1Name" size="sm" theme="light" />
                          <span class="text-sm font-bold text-[#0F172A] truncate">{{ s.player1Name }}</span>
                        </div>
                        <span class="text-xs font-bold text-[#64748B]">vs</span>
                        <div class="flex items-center gap-2 min-w-0">
                          <span class="text-sm font-bold text-[#0F172A] truncate">{{ s.player2Name }}</span>
                          <app-ma-player-avatar-group [players]="s.side2Players ?? []" [fallbackName]="s.player2Name" size="sm" theme="light" />
                        </div>
                      </div>
                      <p class="text-xs font-mono font-bold text-[#334155]">Score: {{ s.scoreSummary }} (v{{ s.version }})</p>
                      <div class="flex flex-wrap gap-2 pt-1 text-xs">
                        <a [routerLink]="['/app/scoring', s.matchId]" class="tos-btn-primary text-xs px-3 py-1.5">
                          Open Scorer
                        </a>
                        @if (auth.activeOrganization()?.id; as oid) {
                          <a
                            [href]="scoringApi.getScoreSheetPdfUrl(oid, s.matchId, 'COMPLETED')"
                            download
                            class="tos-btn-secondary text-xs px-3 py-1.5"
                          >
                            ⬇ Score Sheet PDF
                          </a>
                        }
                        <a [routerLink]="['/umpire/matches', s.matchId]" class="tos-btn-secondary text-xs px-3 py-1.5">
                          Touch Umpire
                        </a>
                        @if (s.courtId) {
                          <a [routerLink]="['/court-display', s.courtId]" class="tos-btn-secondary text-xs px-3 py-1.5">
                            Court Display
                          </a>
                        }
                      </div>
                    </div>
                  }
                </div>
              }
            </section>

            <section class="min-w-0 lg:col-span-6 tos-card p-5 space-y-3">
              <h2 class="text-base font-bold text-[#0F172A]">Ready to Score ({{ ov.readyMatches.length }})</h2>
              @if (ov.readyMatches.length === 0) {
                <p class="text-xs text-[#64748B]">No unstarted fixtures pending scoring in this tournament.</p>
              } @else {
                <div class="space-y-2.5">
                  @for (m of ov.readyMatches; track m.match_id) {
                    <div class="rounded-xl border border-[#E2E8F0] p-3.5 flex flex-wrap items-center justify-between gap-2">
                      <div class="min-w-0 space-y-1">
                        <span class="text-xs font-bold text-[#0755FF]">{{ m.match_code }} · {{ m.category_code }} ({{ m.round_name }})</span>
                        <div class="flex flex-wrap items-center gap-2">
                          <app-ma-player-avatar-group [players]="m.side1Players ?? []" [fallbackName]="m.player1Name" size="sm" theme="light" />
                          <p class="text-sm font-bold text-[#0F172A]">{{ m.player1Name }} vs {{ m.player2Name }}</p>
                          <app-ma-player-avatar-group [players]="m.side2Players ?? []" [fallbackName]="m.player2Name" size="sm" theme="light" />
                        </div>
                      </div>
                      <div class="flex flex-wrap items-center gap-2">
                        @if (auth.activeOrganization()?.id; as oid) {
                          <a
                            [href]="scoringApi.getScoreSheetPdfUrl(oid, m.match_id, 'BLANK')"
                            download
                            class="tos-btn-secondary text-xs px-3 py-2"
                          >
                            Blank Sheet PDF
                          </a>
                        }
                        <button type="button" class="tos-btn-primary text-xs px-3.5 py-2 cursor-pointer" (click)="startMatch(m.match_id)">
                          Start Scoring →
                        </button>
                      </div>
                    </div>
                  }
                </div>
              }
            </section>
          </div>
        } @else if (tournaments().length === 0) {
          <app-tos-state-panel
            title="No tournaments found"
            description="Create a tournament and generate category draws first."
          />
        }
      </div>
    </app-admin-layout>
  `,
})
export class LiveScoringDashboardPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly tourneyApi = inject(TournamentApiService);
  protected readonly scoringApi = inject(ScoringApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(TosToastService);

  protected readonly tournaments = signal<TournamentSummaryDto[]>([]);
  protected readonly overview = signal<LiveOverviewDto | null>(null);
  protected selectedTournamentId = '';

  ngOnInit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.tourneyApi.listTournaments(orgId).subscribe((list) => {
      this.tournaments.set(list);
      if (list.length > 0) {
        this.selectedTournamentId = list[0].id;
        this.loadOverview(list[0].id);
      }
    });
  }

  protected loadOverview(tournamentId: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId || !tournamentId) return;
    this.scoringApi.getOverview(orgId, tournamentId).subscribe((ov) => this.overview.set(ov));
  }

  protected startMatch(matchId: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.scoringApi.startSession(orgId, matchId).subscribe({
      next: () => void this.router.navigate(['/app/scoring', matchId]),
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Unable to start scoring.', tone: 'error' }),
    });
  }
}
