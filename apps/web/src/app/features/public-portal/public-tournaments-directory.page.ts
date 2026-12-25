import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ViewportService } from '../../core/layout/viewport.service';
import {
  PublicPortalApiService,
  PublicRankingDto,
  PublicTournamentSummaryDto,
} from '../../core/public/public-portal.service';
import { MaPublicTournamentCardComponent } from '../../shared/ui/ma-public-tournament-card.component';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';

@Component({
  selector: 'app-public-tournaments-directory-page',
  standalone: true,
  imports: [FormsModule, RouterLink, TosBrandLogoComponent, MaPublicTournamentCardComponent],
  template: `
    <div class="min-h-dvh bg-[#F5F7FC] text-[#0F172A]">
      <header class="bg-white border-b border-[#E2E8F0] pt-[env(safe-area-inset-top)]">
        <div class="max-w-6xl mx-auto px-3 sm:px-4 min-h-16 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          <a routerLink="/" class="shrink-0"><app-tos-brand-logo theme="light" /></a>
          <nav class="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-semibold">
            <a routerLink="/tournaments" class="inline-flex items-center min-h-[36px] sm:min-h-0" [class]="tab() === 'tournaments' ? 'text-[#0755FF] font-bold' : 'text-[#475569] hover:text-[#0755FF]'">Tournaments</a>
            <a routerLink="/rankings" class="inline-flex items-center min-h-[36px] sm:min-h-0" [class]="tab() === 'rankings' ? 'text-[#0755FF] font-bold' : 'text-[#475569] hover:text-[#0755FF]'">Rankings</a>
            <a routerLink="/player/portal" class="inline-flex items-center min-h-[36px] sm:min-h-0 text-[#475569] hover:text-[#0755FF]">Player Portal</a>
            <a routerLink="/auth/login" class="tos-btn-secondary !min-h-[36px] sm:!min-h-[34px] px-3 py-1.5 text-xs whitespace-nowrap">Organizer Login</a>
          </nav>
        </div>
      </header>

      <main class="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
        <section class="relative overflow-hidden rounded-3xl bg-[#06183A] text-white p-6 sm:p-9 flex flex-wrap items-center justify-between gap-6 shadow-xl">
          <img
            src="/images/tournaments-hero-banner.webp"
            width="1600"
            height="560"
            fetchpriority="high"
            alt="Female badminton player swinging at shuttlecock in stadium"
            class="pointer-events-none absolute inset-y-0 right-0 h-full w-full lg:w-[78%] object-cover object-right opacity-95"
          />
          <div
            aria-hidden="true"
            class="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06183A] via-[#06183A]/90 to-transparent"
          ></div>
          <div class="relative z-10 max-w-xl space-y-3">
            <span class="inline-flex items-center gap-1.5 rounded-full border border-[#22E3D1]/30 bg-white/8 px-3 py-1 text-[11px] font-semibold text-[#5EEAD4]">
              🏸 Badminton Tournament Management SaaS
            </span>
            <h1 class="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
              {{ tab() === 'rankings' ? 'Badminton ELO Leaderboard' : 'Discover Public Badminton Tournaments' }}
            </h1>
            <p class="text-xs sm:text-sm text-slate-200/90 max-w-lg">
              Find and participate in live, upcoming, and registration-open badminton events across clubs, schools, colleges, and corporates.
            </p>
            <div class="flex flex-wrap gap-2.5 pt-1 text-xs font-bold">
              <button type="button" class="rounded-full px-4 py-2 cursor-pointer shadow-sm transition-all" [class]="tab() === 'tournaments' ? 'bg-white text-[#06182F]' : 'bg-[#0B2242]/80 border border-white/25 text-white hover:bg-white/15'" (click)="switchTab('tournaments')">
                Explore Tournaments
              </button>
              <button type="button" class="rounded-full px-4 py-2 cursor-pointer shadow-sm transition-all" [class]="tab() === 'rankings' ? 'bg-white text-[#06182F]' : 'bg-[#0B2242]/80 border border-white/25 text-white hover:bg-white/15'" (click)="switchTab('rankings')">
                Rankings Leaderboard
              </button>
              <a routerLink="/auth/register" class="rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] px-4 py-2 text-white shadow-md">
                + Create Tournament
              </a>
            </div>
          </div>
        </section>

        @if (tab() === 'tournaments') {
          <section class="tos-card p-4 grid gap-3 sm:grid-cols-5 items-end text-xs">
            <div class="sm:col-span-2">
              <label for="dir-q" class="block font-semibold text-[#334155] mb-1">Search Name / Organizer</label>
              <input id="dir-q" type="search" [(ngModel)]="q" (ngModelChange)="loadTournaments()" class="tos-input" placeholder="e.g. Open, Corporate, Smash" />
            </div>
            <div>
              <label for="dir-city" class="block font-semibold text-[#334155] mb-1">City</label>
              <input id="dir-city" type="text" [(ngModel)]="city" (ngModelChange)="loadTournaments()" class="tos-input" placeholder="Pune, Bengaluru…" />
            </div>
            <div>
              <label for="dir-lvl" class="block font-semibold text-[#334155] mb-1">Level</label>
              <select id="dir-lvl" [(ngModel)]="level" (ngModelChange)="loadTournaments()" class="tos-input">
                <option value="">All Levels</option>
                <option value="CLUB">Club</option>
                <option value="DISTRICT">District</option>
                <option value="STATE">State</option>
                <option value="NATIONAL">National</option>
                <option value="CORPORATE">Corporate</option>
              </select>
            </div>
            <label class="inline-flex items-center gap-2 font-semibold text-[#0F172A] cursor-pointer pb-2">
              <input type="checkbox" [(ngModel)]="freeOnly" (ngModelChange)="loadTournaments()" />
              <span>Has Free Categories (₹0)</span>
            </label>
          </section>

          @if (tournaments().length === 0) {
            <section class="tos-card p-8 text-center text-sm text-[#64748B]">
              No published tournaments matched your filters.
            </section>
          } @else {
            <section class="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              @for (t of tournaments(); track t.slug) {
                <app-ma-public-tournament-card [tournament]="t" />
              }
            </section>
          }
        } @else {
          <section class="tos-card p-4 grid gap-3 sm:grid-cols-3 items-end text-xs">
            <div>
              <label for="rk-q" class="block font-semibold text-[#334155] mb-1">Player / Club</label>
              <input id="rk-q" type="search" [(ngModel)]="q" (ngModelChange)="loadRankings()" class="tos-input" placeholder="Search player or academy…" />
            </div>
            <div>
              <label for="rk-city" class="block font-semibold text-[#334155] mb-1">City</label>
              <input id="rk-city" type="text" [(ngModel)]="city" (ngModelChange)="loadRankings()" class="tos-input" placeholder="Filter by city…" />
            </div>
          </section>

          <section class="tos-card p-4 sm:p-5">
            @if (rankings().length === 0) {
              <p class="text-sm text-[#64748B] text-center py-6">No rated match results published yet.</p>
            } @else if (viewport.isBelowMd()) {
              <!-- Mobile Ranking Cards -->
              <div class="divide-y divide-[#E2E8F0]">
                @for (r of rankings(); track r.playerId; let idx = $index) {
                  <div class="py-3 flex items-center justify-between gap-3">
                    <div class="min-w-0">
                      <p class="text-sm font-bold text-[#0F172A] truncate">
                        <span class="text-[#0755FF] mr-1">#{{ idx + 1 }}</span>{{ r.playerName }}
                      </p>
                      <p class="text-[11px] text-[#64748B] truncate">{{ r.clubName || 'Independent' }}{{ r.city ? ' · ' + r.city : '' }}</p>
                      <p class="text-[11px] text-[#475569]">{{ r.matchesPlayed }} played · {{ r.matchesWon }} won</p>
                    </div>
                    <span class="rounded-lg bg-[#EFF6FF] px-2.5 py-1 font-mono text-sm font-black text-[#0755FF] tabular-nums shrink-0">
                      {{ r.eloRating }}
                    </span>
                  </div>
                }
              </div>
            } @else {
              <!-- Desktop Rankings Table -->
              <div class="overflow-x-auto">
                <table class="w-full text-sm text-left">
                <thead class="text-xs uppercase text-[#64748B] border-b border-[#E2E8F0]">
                  <tr>
                    <th class="py-2 pr-3">#</th>
                    <th class="py-2 px-2">Player</th>
                    <th class="py-2 px-2">Club / City</th>
                    <th class="py-2 px-2">Organization</th>
                    <th class="py-2 px-2 text-right">Played</th>
                    <th class="py-2 px-2 text-right">Won</th>
                    <th class="py-2 pl-2 text-right">ELO Rating</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#F1F5F9]">
                  @for (r of rankings(); track r.playerId; let idx = $index) {
                    <tr class="hover:bg-[#F8FAFC]">
                      <td class="py-2.5 pr-3 font-bold text-[#0755FF]">#{{ idx + 1 }}</td>
                      <td class="py-2.5 px-2 font-semibold text-[#0F172A]">{{ r.playerName }}</td>
                      <td class="py-2.5 px-2 text-xs text-[#475569]">{{ r.clubName || 'Independent' }}{{ r.city ? ' · ' + r.city : '' }}</td>
                      <td class="py-2.5 px-2 text-xs text-[#64748B]">{{ r.organizationName }}</td>
                      <td class="py-2.5 px-2 text-right tabular-nums">{{ r.matchesPlayed }}</td>
                      <td class="py-2.5 px-2 text-right tabular-nums">{{ r.matchesWon }}</td>
                      <td class="py-2.5 pl-2 text-right font-mono font-bold text-[#0755FF] tabular-nums">{{ r.eloRating }}</td>
                    </tr>
                  }
                </tbody>
              </table>
              </div>
            }
          </section>
        }
      </main>
    </div>
  `,
})
export class PublicTournamentsDirectoryPage implements OnInit {
  private readonly api = inject(PublicPortalApiService);
  private readonly route = inject(ActivatedRoute);
  protected readonly viewport = inject(ViewportService);

  protected readonly tab = signal<'tournaments' | 'rankings'>('tournaments');
  protected readonly tournaments = signal<PublicTournamentSummaryDto[]>([]);
  protected readonly rankings = signal<PublicRankingDto[]>([]);

  protected q = '';
  protected city = '';
  protected level = '';
  protected freeOnly = false;

  ngOnInit(): void {
    const mode = this.route.snapshot.data['directoryTab'];
    if (mode === 'rankings') {
      this.switchTab('rankings');
    } else {
      this.loadTournaments();
    }
  }

  protected switchTab(next: 'tournaments' | 'rankings'): void {
    this.tab.set(next);
    if (next === 'rankings') this.loadRankings();
    else this.loadTournaments();
  }

  protected loadTournaments(): void {
    this.api
      .listTournaments({
        q: this.q.trim() || undefined,
        city: this.city.trim() || undefined,
        level: this.level || undefined,
        freeOnly: this.freeOnly,
      })
      .subscribe((list) => this.tournaments.set(list));
  }

  protected loadRankings(): void {
    this.api.getRankings(this.q.trim(), this.city.trim()).subscribe((list) => this.rankings.set(list));
  }
}
