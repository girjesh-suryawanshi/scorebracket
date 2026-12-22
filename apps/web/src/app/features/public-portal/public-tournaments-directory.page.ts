import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  PublicPortalApiService,
  PublicRankingDto,
  PublicTournamentSummaryDto,
} from '../../core/public/public-portal.service';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';

@Component({
  selector: 'app-public-tournaments-directory-page',
  standalone: true,
  imports: [FormsModule, RouterLink, TosBrandLogoComponent, TosStatusBadgeComponent],
  template: `
    <div class="min-h-screen bg-[#F5F7FC] text-[#0F172A]">
      <header class="bg-white border-b border-[#E2E8F0]">
        <div class="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <a routerLink="/"><app-tos-brand-logo theme="light" /></a>
          <nav class="flex items-center gap-3 text-xs font-semibold">
            <a routerLink="/tournaments" [class]="tab() === 'tournaments' ? 'text-[#0755FF] font-bold' : 'text-[#475569] hover:text-[#0755FF]'">Tournaments</a>
            <a routerLink="/rankings" [class]="tab() === 'rankings' ? 'text-[#0755FF] font-bold' : 'text-[#475569] hover:text-[#0755FF]'">Rankings</a>
            <a routerLink="/player/portal" class="text-[#475569] hover:text-[#0755FF]">Player Portal</a>
            <a routerLink="/auth/login" class="tos-btn-secondary px-3 py-1.5">Organizer Login</a>
          </nav>
        </div>
      </header>

      <main class="max-w-6xl mx-auto px-4 py-7 space-y-6">
        <section class="rounded-2xl bg-gradient-to-r from-[#06182F] via-[#0B2D5B] to-[#0755FF] text-white p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p class="text-xs font-semibold text-[#00DCE5]">MatchArena Public Badminton Hub</p>
            <h1 class="text-2xl sm:text-3xl font-black">
              {{ tab() === 'rankings' ? 'Badminton ELO Leaderboard' : 'Discover Public Badminton Tournaments' }}
            </h1>
          </div>
          <div class="flex gap-2 text-xs font-semibold">
            <button type="button" class="rounded-lg px-3.5 py-2 cursor-pointer" [class]="tab() === 'tournaments' ? 'bg-white text-[#06182F]' : 'bg-white/15 text-white'" (click)="switchTab('tournaments')">
              Tournaments
            </button>
            <button type="button" class="rounded-lg px-3.5 py-2 cursor-pointer" [class]="tab() === 'rankings' ? 'bg-white text-[#06182F]' : 'bg-white/15 text-white'" (click)="switchTab('rankings')">
              Rankings Leaderboard
            </button>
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
            <section class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              @for (t of tournaments(); track t.slug) {
                <article class="tos-card p-5 flex flex-col justify-between gap-4">
                  <div class="space-y-1.5">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-[11px] font-bold text-[#0755FF]">{{ t.level }}</span>
                      <app-tos-status-badge [label]="t.status" [tone]="t.status === 'REGISTRATION_OPEN' ? 'success' : 'info'" />
                    </div>
                    <h2 class="text-base font-bold text-[#0F172A]">{{ t.name }}</h2>
                    <p class="text-xs text-[#64748B]">{{ t.organizationName }}</p>
                    <p class="text-xs text-[#475569]">
                      📍 {{ t.venueName || 'Venue TBA' }}{{ t.city ? ', ' + t.city : '' }}
                    </p>
                    @if (t.startDate) {
                      <p class="text-xs text-[#475569]">📅 {{ t.startDate }}{{ t.endDate ? ' – ' + t.endDate : '' }}</p>
                    }
                  </div>
                  <div class="flex gap-2 pt-2 border-t border-[#F1F5F9]">
                    <a [routerLink]="['/t', t.slug]" class="tos-btn-secondary flex-1 justify-center text-xs py-1.5">Details</a>
                    <a [routerLink]="['/t', t.slug, 'register']" class="tos-btn-primary flex-1 justify-center text-xs py-1.5">Register →</a>
                  </div>
                </article>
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

          <section class="tos-card overflow-x-auto p-5">
            @if (rankings().length === 0) {
              <p class="text-sm text-[#64748B] text-center py-6">No rated match results published yet.</p>
            } @else {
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
