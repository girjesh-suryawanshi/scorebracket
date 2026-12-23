import { isPlatformBrowser } from '@angular/common';
import { Component, inject, OnDestroy, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PublicPortalApiService, TokenizedLiveScoringDto } from '../../core/public/public-portal.service';
import { MaPlayerAvatarGroupComponent } from '../../shared/ui/ma-player-avatar-group.component';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';

@Component({
  selector: 'app-public-live-scoring-page',
  standalone: true,
  imports: [RouterLink, TosBrandLogoComponent, TosStatusBadgeComponent, MaPlayerAvatarGroupComponent],
  template: `
    <div class="min-h-screen bg-[#06182F] text-white">
      <header class="border-b border-white/10 bg-[#041122]">
        <div class="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <a routerLink="/"><app-tos-brand-logo theme="dark" /></a>
          <div class="flex items-center gap-2 text-xs">
            <app-tos-status-badge
              [label]="sseConnected() ? 'AUTO-UPDATING LIVE' : 'READ-ONLY SCOREBOARD'"
              [tone]="sseConnected() ? 'live' : 'info'"
            />
          </div>
        </div>
      </header>

      <main class="max-w-5xl mx-auto px-4 py-6 space-y-5">
        @if (loading()) {
          <section class="rounded-2xl border border-white/15 bg-white/5 p-8 text-center text-sm text-slate-300">
            Loading live scoreboard…
          </section>
        } @else if (data(); as d) {
          @if (!d.accessible || !d.tournament) {
            <section class="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-8 text-center space-y-3">
              <app-tos-status-badge [label]="d.blockCode || 'UNAVAILABLE'" tone="warning" />
              <h1 class="text-xl font-bold">Live Scoreboard Unavailable</h1>
              <p class="text-sm text-slate-300 max-w-lg mx-auto">
                {{ d.blockMessage || 'This live scoring link is inactive, expired, or has been revoked.' }}
              </p>
            </section>
          } @else {
            <section class="relative overflow-hidden rounded-2xl bg-[#06182F] p-5 sm:p-6 flex flex-wrap items-start justify-between gap-4 border border-white/15 shadow-lg">
              <img
                src="/images/card-live.webp"
                width="960"
                height="360"
                alt=""
                aria-hidden="true"
                class="pointer-events-none absolute inset-y-0 right-0 h-full w-full sm:w-2/3 object-cover object-center opacity-70"
              />
              <div
                aria-hidden="true"
                class="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06182F] via-[#06182F]/90 to-[#06182F]/35"
              ></div>
              <div class="relative z-10">
                <p class="text-xs font-semibold text-[#5EEAD4]">{{ d.tournament.organizationName }} · Badminton · {{ d.tournament.level }}</p>
                <h1 class="text-xl sm:text-3xl font-black">{{ d.tournament.name }}</h1>
                <p class="text-xs text-slate-200 mt-1">
                  {{ d.tournament.venueName || 'Venue' }}{{ d.tournament.city ? ' · ' + d.tournament.city : '' }}
                </p>
              </div>
              <div class="relative z-10 text-right space-y-1">
                <app-tos-status-badge [label]="d.tournament.status" tone="success" />
                <p class="text-[11px] text-slate-200">Public Read-Only Scoreboard</p>
              </div>
            </section>

            <!-- Live Court Cards -->
            <section class="space-y-3">
              <div class="flex items-center justify-between">
                <h2 class="text-base font-bold text-[#5EEAD4]">Live &amp; Recent Court Matches ({{ d.liveMatches.length }})</h2>
                <span class="text-[11px] text-slate-300">Updates automatically — no refresh needed</span>
              </div>

              @if (d.liveMatches.length === 0) {
                <div class="rounded-2xl border border-white/15 bg-white/5 p-6 text-center text-xs text-slate-300">
                  No active scoring sessions at the moment. Live scores will appear automatically as soon as umpires start a match.
                </div>
              } @else {
                <div class="grid gap-4 md:grid-cols-2">
                  @for (lm of d.liveMatches; track lm.matchId) {
                    <div class="rounded-2xl border border-white/15 bg-white/5 p-5 space-y-3 ma-animate-enter">
                      <div class="flex items-center justify-between text-xs">
                        <span class="font-bold text-[#5EEAD4]">{{ lm.courtName || 'Court Assigned' }} · {{ lm.matchCode }}</span>
                        <app-tos-status-badge [label]="lm.status" [tone]="lm.status === 'IN_PROGRESS' ? 'live' : 'success'" />
                      </div>
                      <p class="text-xs text-slate-300">{{ lm.categoryName }} · {{ lm.roundName }}</p>
                      <div class="grid grid-cols-3 items-center gap-2 py-2 border-y border-white/10">
                        <div class="flex items-center gap-2 min-w-0">
                          <app-ma-player-avatar-group
                            [players]="lm.side1Players ?? []"
                            [fallbackName]="lm.player1Name"
                            size="sm"
                            [serving]="lm.servingSide === 1"
                          />
                          <p class="text-sm sm:text-base font-bold text-white truncate">
                            {{ lm.player1Name }}
                          </p>
                        </div>
                        <p class="text-center font-mono text-2xl sm:text-3xl font-black text-[#5EEAD4] tabular-nums">
                          {{ lm.side1Points }} – {{ lm.side2Points }}
                        </p>
                        <div class="flex items-center justify-end gap-2 min-w-0">
                          <p class="text-sm sm:text-base font-bold text-white text-right truncate">
                            {{ lm.player2Name }}
                          </p>
                          <app-ma-player-avatar-group
                            [players]="lm.side2Players ?? []"
                            [fallbackName]="lm.player2Name"
                            size="sm"
                            [serving]="lm.servingSide === 2"
                          />
                        </div>
                      </div>
                      <div class="flex items-center justify-between text-[11px] text-slate-300">
                        <span>Game {{ lm.currentGame }}</span>
                        <span class="font-mono font-semibold text-white">{{ lm.scoreSummary || 'In play' }}</span>
                      </div>
                    </div>
                  }
                </div>
              }
            </section>

            <!-- Match Results & Fixtures Table -->
            @if (d.matches.length > 0) {
              <section class="rounded-2xl border border-white/15 bg-white/5 p-5 space-y-3">
                <h2 class="text-base font-bold text-white">Tournament Matches &amp; Results ({{ d.matches.length }})</h2>
                <div class="divide-y divide-white/10 text-xs">
                  @for (m of d.matches; track m.matchId) {
                    <div class="py-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span class="font-bold text-[#00DCE5]">{{ m.matchCode }} · {{ m.categoryName }} ({{ m.roundName }})</span>
                        <p class="font-semibold text-white mt-0.5">{{ m.player1Name }} vs {{ m.player2Name }}</p>
                      </div>
                      <div class="text-right">
                        <p class="font-mono font-bold text-[#00DCE5]">{{ m.scoreSummary || m.status }}</p>
                        @if (m.courtName) {
                          <p class="text-[11px] text-slate-400">{{ m.courtName }}</p>
                        }
                      </div>
                    </div>
                  }
                </div>
              </section>
            }
          }
        }
      </main>
    </div>
  `,
})
export class PublicLiveScoringPage implements OnInit, OnDestroy {
  private readonly api = inject(PublicPortalApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly title = inject(Title);
  private readonly platformId = inject(PLATFORM_ID);

  protected readonly loading = signal(true);
  protected readonly data = signal<TokenizedLiveScoringDto | null>(null);
  protected readonly sseConnected = signal(false);

  private token = '';
  private es?: EventSource;
  private pollTimer?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    this.token = this.route.snapshot.paramMap.get('token') ?? '';
    this.refreshData();

    if (isPlatformBrowser(this.platformId) && this.token) {
      this.connectSse();
      this.pollTimer = setInterval(() => this.refreshData(false), 15000);
    }
  }

  ngOnDestroy(): void {
    this.es?.close();
    if (this.pollTimer) clearInterval(this.pollTimer);
  }

  private refreshData(initial = true): void {
    this.api.getTokenizedLiveScoring(this.token).subscribe({
      next: (res) => {
        this.data.set(res);
        if (initial) this.loading.set(false);
        if (res.tournament) {
          this.title.setTitle(`${res.tournament.name} — Live Scores`);
        }
        if (!res.accessible && this.es) {
          this.es.close();
          this.sseConnected.set(false);
        }
      },
      error: (err) => {
        if (initial) this.loading.set(false);
        this.data.set({
          accessible: false,
          blockCode: 'UNAVAILABLE',
          blockMessage: err?.error?.detail ?? 'Live scoring link is unavailable.',
          startsAt: null,
          expiresAt: null,
          tournament: null,
          liveMatches: [],
          matches: [],
        });
      },
    });
  }

  private connectSse(): void {
    this.es = new EventSource(this.api.getTokenizedLiveScoringStreamUrl(this.token));
    this.es.addEventListener('connected', () => this.sseConnected.set(true));
    this.es.addEventListener('score-update', () => this.refreshData(false));
    this.es.onerror = () => this.sseConnected.set(false);
  }
}
