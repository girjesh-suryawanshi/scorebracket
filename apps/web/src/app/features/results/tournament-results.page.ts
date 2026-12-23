import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import {
  CategoryResultsDto,
  ResultsCertificatesApiService,
  TournamentResultsDto,
} from '../../core/results/results-certificates.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosKpiCardComponent } from '../../shared/ui/tos-kpi-card.component';
import { TosModalShellComponent } from '../../shared/ui/tos-modal.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-tournament-results-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    AdminLayoutComponent,
    TosKpiCardComponent,
    TosStatusBadgeComponent,
    TosModalShellComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Results & Standings"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      @if (data(); as d) {
        <div class="max-w-7xl mx-auto space-y-5">
          <!-- Banner matching 016 / 032 -->
          <section class="relative overflow-hidden rounded-2xl bg-[#06182F] text-white p-5 sm:p-6 space-y-3 shadow-md">
            <img
              src="/images/certificates-podium-banner.webp"
              width="1600"
              height="620"
              alt=""
              aria-hidden="true"
              class="pointer-events-none absolute inset-y-0 right-0 h-full w-full sm:w-2/3 object-cover object-right opacity-85"
            />
            <div
              aria-hidden="true"
              class="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06182F] via-[#06182F]/90 to-transparent"
            ></div>
            <div class="relative z-10 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p class="text-xs text-[#22E3D1] font-semibold">{{ d.tournamentName }} · Official Results &amp; Rankings</p>
                <h1 class="text-2xl font-bold">Tournament Results, Podium &amp; Standings</h1>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <a [href]="exportCsvUrl()" target="_blank" rel="noopener" class="rounded-lg bg-white/15 hover:bg-white/25 px-3 py-2 text-xs font-semibold">
                  Export CSV
                </a>
                <a [routerLink]="['/app/tournaments', d.tournamentId, 'certificates']" class="rounded-lg bg-white text-[#06182F] hover:bg-slate-100 px-3.5 py-2 text-xs font-bold">
                  Generate Certificates →
                </a>
                <a [routerLink]="['/app/tournaments', d.tournamentId, 'overview']" class="rounded-lg bg-white/15 hover:bg-white/25 px-3 py-2 text-xs font-semibold">
                  ← Overview
                </a>
              </div>
            </div>
          </section>

          <section class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <app-tos-kpi-card label="Categories" [value]="d.totalCategories" tone="blue"><span kpiIcon>📚</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Total Matches" [value]="d.totalMatches" tone="purple"><span kpiIcon>🏸</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Completed" [value]="d.completedMatches" tone="green"><span kpiIcon>✓</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Completion" [value]="completionPct() + '%'" tone="cyan"><span kpiIcon>🏆</span></app-tos-kpi-card>
          </section>

          <!-- Category Pills -->
          <div class="flex flex-wrap gap-2">
            @for (cat of d.categories; track cat.categoryId) {
              <button
                type="button"
                class="rounded-xl px-4 py-2 text-xs font-bold cursor-pointer border transition-colors"
                [class]="activeCat()!.categoryId === cat.categoryId ? 'bg-[#0755FF] text-white border-[#0755FF]' : 'bg-white text-[#334155] border-[#E2E8F0] hover:bg-[#F8FAFC]'"
                (click)="selectedCategoryId.set(cat.categoryId)"
              >
                {{ cat.categoryCode }} · {{ cat.categoryName }} @if (cat.locked) { 🔒 }
              </button>
            }
          </div>

          @if (activeCat(); as cat) {
            <div class="grid gap-4 lg:grid-cols-12 items-start">
              <!-- Left: Standings + Match Results (8 cols) -->
              <section class="min-w-0 lg:col-span-8 space-y-4">
                <div class="tos-card p-5 space-y-4">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 class="text-base font-bold text-[#0F172A]">{{ cat.categoryName }} — Standings &amp; Rankings</h2>
                      <p class="text-xs text-[#64748B]">Format: {{ cat.drawFormat }} · BWF Official Tie-Breakers</p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 text-xs">
                      <app-tos-status-badge [label]="cat.locked ? 'FINALIZED & LOCKED' : 'OPEN'" [tone]="cat.locked ? 'success' : 'warning'" />
                      @if (!cat.locked) {
                        <button type="button" class="tos-btn-secondary px-3 py-1.5 text-xs cursor-pointer" (click)="recompute(cat)">
                          Recompute
                        </button>
                        <button type="button" class="tos-btn-primary px-3 py-1.5 text-xs cursor-pointer" (click)="finalize(cat)">
                          ✓ Finalize &amp; Lock
                        </button>
                      } @else {
                        <button type="button" class="rounded-lg border border-amber-300 bg-amber-50 text-amber-800 px-3 py-1.5 font-semibold cursor-pointer" (click)="openUnfinalizeModal(cat)">
                          Audit-Unfinalize
                        </button>
                      }
                      <button type="button" class="rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 px-3 py-1.5 font-semibold cursor-pointer" (click)="syncElo(cat)">
                        Sync ELO
                      </button>
                    </div>
                  </div>

                  <div class="overflow-x-auto">
                    <table class="w-full text-left text-xs">
                      <thead>
                        <tr class="border-b border-[#E2E8F0] text-[#64748B]">
                          <th class="py-2 pr-3">Rank</th>
                          <th class="py-2 pr-3">Player / Team</th>
                          <th class="py-2 pr-3">Award</th>
                          <th class="py-2 pr-3">P</th>
                          <th class="py-2 pr-3">W</th>
                          <th class="py-2 pr-3">L</th>
                          <th class="py-2 pr-3">GD</th>
                          <th class="py-2">PD</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-[#F1F5F9]">
                        @for (st of cat.standings; track st.registrationId) {
                          <tr>
                            <td class="py-2.5 pr-3 font-black text-[#0755FF]">#{{ st.rankPosition }}</td>
                            <td class="py-2.5 pr-3 font-bold text-[#0F172A]">{{ st.participantName }}</td>
                            <td class="py-2.5 pr-3"><app-tos-status-badge [label]="st.awardLabel" [tone]="st.rankPosition <= 3 ? 'success' : 'neutral'" /></td>
                            <td class="py-2.5 pr-3">{{ st.matchesPlayed }}</td>
                            <td class="py-2.5 pr-3 font-semibold text-emerald-700">{{ st.matchesWon }}</td>
                            <td class="py-2.5 pr-3">{{ st.matchesLost }}</td>
                            <td class="py-2.5 pr-3 font-mono">{{ st.gameDiff }}</td>
                            <td class="py-2.5 font-mono">{{ st.pointDiff }}</td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>

                <div class="tos-card p-5 space-y-3">
                  <h2 class="text-base font-bold text-[#0F172A]">Match Results ({{ cat.matches.length }})</h2>
                  <div class="divide-y divide-[#F1F5F9] text-xs">
                    @for (m of cat.matches; track m.matchId) {
                      <div class="py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span class="font-bold text-[#0755FF]">{{ m.matchCode }} ({{ m.roundName }})</span>
                          <span class="ml-2 font-semibold text-[#0F172A]">{{ m.player1Name }} vs {{ m.player2Name }}</span>
                        </div>
                        <div class="flex items-center gap-2">
                          <span class="font-mono font-bold">{{ m.scoreSummary || '—' }}</span>
                          <app-tos-status-badge [label]="m.status" [tone]="m.status === 'COMPLETED' ? 'success' : 'neutral'" />
                        </div>
                      </div>
                    }
                  </div>
                </div>
              </section>

              <!-- Right: Podium Showcase Card matching 016 / 032 (4 cols) -->
              <aside class="min-w-0 lg:col-span-4 tos-card p-5 space-y-4">
                <h2 class="text-base font-bold text-[#0F172A]">Official Podium</h2>
                @if (cat.standings.length === 0) {
                  <p class="text-xs text-[#64748B]">No completed matches yet.</p>
                } @else {
                  <div class="space-y-3">
                    @for (p of cat.standings.slice(0, 3); track p.registrationId) {
                      <div class="rounded-xl p-3.5 border flex items-center justify-between gap-3"
                           [class]="p.rankPosition === 1 ? 'bg-amber-50 border-amber-300' : p.rankPosition === 2 ? 'bg-slate-50 border-slate-300' : 'bg-orange-50 border-orange-200'">
                        <div>
                          <p class="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">{{ p.awardLabel }}</p>
                          <p class="text-sm font-black text-[#0F172A]">{{ p.participantName }}</p>
                        </div>
                        <span class="h-8 w-8 rounded-full flex items-center justify-center text-sm font-black"
                              [class]="p.rankPosition === 1 ? 'bg-amber-400 text-black' : p.rankPosition === 2 ? 'bg-slate-300 text-black' : 'bg-orange-300 text-black'">
                          {{ p.rankPosition }}
                        </span>
                      </div>
                    }
                  </div>
                }

                @if (cat.plateStandings?.length) {
                  <div class="pt-4 border-t border-[#E2E8F0] space-y-2">
                    <h3 class="text-xs font-bold uppercase tracking-wider text-[#0755FF]">Plate / Consolation Podium</h3>
                    @for (ps of cat.plateStandings ?? []; track ps.registrationId) {
                      <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 flex items-center justify-between text-xs">
                        <span class="font-bold text-[#0F172A]">#{{ ps.rankPosition }} {{ ps.participantName }}</span>
                        <span class="font-semibold text-[#0755FF]">{{ ps.awardLabel }}</span>
                      </div>
                    }
                  </div>
                }
              </aside>
            </div>
          }
        </div>
      }

      <app-tos-modal-shell [open]="unfinalizeOpen()" title="Audit-Unfinalize Category Results" subtitle="Unlocking results requires an audited reason" (closed)="unfinalizeOpen.set(false)">
        <div class="space-y-3 text-sm">
          <div>
            <label for="res-unfinalize-reason" class="block text-xs font-semibold text-[#334155] mb-1">Audit Reason</label>
            <input id="res-unfinalize-reason" type="text" [(ngModel)]="unfinalizeReason" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" placeholder="e.g. Official protest upheld by Chief Referee" />
          </div>
          <div class="flex justify-end gap-2">
            <button type="button" class="tos-btn-secondary text-xs px-3 py-2 cursor-pointer" (click)="unfinalizeOpen.set(false)">Cancel</button>
            <button type="button" class="tos-btn-primary text-xs px-4 py-2 cursor-pointer" (click)="submitUnfinalize()">Confirm Unlock</button>
          </div>
        </div>
      </app-tos-modal-shell>
    </app-admin-layout>
  `,
})
export class TournamentResultsPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(ResultsCertificatesApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(TosToastService);

  protected readonly data = signal<TournamentResultsDto | null>(null);
  protected readonly selectedCategoryId = signal<string | null>(null);
  protected readonly unfinalizeOpen = signal(false);
  protected unfinalizeReason = '';
  private targetCatId: string | null = null;

  protected readonly activeCat = computed(() => {
    const cats = this.data()?.categories ?? [];
    return cats.find((c) => c.categoryId === this.selectedCategoryId()) ?? cats[0] ?? null;
  });

  protected readonly completionPct = computed(() => {
    const d = this.data();
    if (!d || d.totalMatches === 0) return 0;
    return Math.round((d.completedMatches * 100) / d.totalMatches);
  });

  protected readonly exportCsvUrl = computed(() => {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.data()?.tournamentId;
    return orgId && tid ? `/api/v1/organizations/${orgId}/tournaments/${tid}/results/export.csv` : '#';
  });

  ngOnInit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.route.snapshot.paramMap.get('id');
    if (!orgId || !tid) return;
    this.api.getResults(orgId, tid).subscribe((res) => this.data.set(res));
  }

  protected recompute(cat: CategoryResultsDto): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.data()?.tournamentId;
    if (!orgId || !tid) return;
    this.api.recomputeStandings(orgId, tid, cat.categoryId).subscribe({
      next: (res) => {
        this.data.set(res);
        this.toast.show({ title: `${cat.categoryCode} standings recomputed.`, tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Recompute blocked.', tone: 'error' }),
    });
  }

  protected finalize(cat: CategoryResultsDto): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.data()?.tournamentId;
    if (!orgId || !tid) return;
    this.api.finalizeCategory(orgId, tid, cat.categoryId).subscribe({
      next: (res) => {
        this.data.set(res);
        this.toast.show({ title: `${cat.categoryCode} finalized and locked.`, tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Finalization failed.', tone: 'error' }),
    });
  }

  protected openUnfinalizeModal(cat: CategoryResultsDto): void {
    this.targetCatId = cat.categoryId;
    this.unfinalizeReason = '';
    this.unfinalizeOpen.set(true);
  }

  protected submitUnfinalize(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.data()?.tournamentId;
    if (!orgId || !tid || !this.targetCatId || !this.unfinalizeReason.trim()) return;
    this.api.unfinalizeCategory(orgId, tid, this.targetCatId, this.unfinalizeReason).subscribe({
      next: (res) => {
        this.data.set(res);
        this.unfinalizeOpen.set(false);
        this.toast.show({ title: 'Category results unlocked with audit log.', tone: 'warning' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Unlock failed.', tone: 'error' }),
    });
  }

  protected syncElo(cat: CategoryResultsDto): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.data()?.tournamentId;
    if (!orgId || !tid) return;
    this.api.applyEloForCategory(orgId, tid, cat.categoryId).subscribe({
      next: (res) => this.toast.show({ title: `Synced ELO ratings across ${res.appliedMatches} completed match(es).`, tone: 'success' }),
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'ELO sync failed.', tone: 'error' }),
    });
  }
}
