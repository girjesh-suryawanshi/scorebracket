import { isPlatformBrowser } from '@angular/common';
import { Component, computed, inject, OnDestroy, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import {
  PublicLiveMatchDto,
  PublicMatchDto,
  PublicPortalApiService,
  TokenizedLiveScoringDto,
} from '../../core/public/public-portal.service';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';

@Component({
  selector: 'app-public-live-tv-overlay-page',
  standalone: true,
  imports: [TosStatusBadgeComponent],
  template: `
    @if (displayMode() === 'overlay') {
      <!-- Broadcast OBS / YouTube Lower-Third Overlay -->
      <div class="min-h-screen flex flex-col justify-end p-6" [class]="chromaGreen() ? 'bg-[#00FF00]' : 'bg-transparent'">
        @if (data(); as d) {
          @if (!d.accessible) {
            <div class="max-w-md rounded-xl bg-black/85 text-white px-4 py-3 text-xs font-semibold">
              Overlay Unavailable ({{ d.blockCode || 'INACTIVE' }})
            </div>
          } @else if (featuredMatch(); as lm) {
            <div class="max-w-xl rounded-2xl overflow-hidden shadow-2xl border border-white/20 bg-[#06182F]/95 text-white backdrop-blur">
              <div class="bg-[#0755FF] px-4 py-1.5 flex items-center justify-between text-[11px] font-bold tracking-wide uppercase">
                <span>{{ d.tournament?.name }} · {{ lm.categoryName }}</span>
                <span>{{ lm.courtName || lm.matchCode }} · G{{ lm.currentGame }}</span>
              </div>
              <div class="divide-y divide-white/10">
                <div class="px-4 py-2.5 flex items-center justify-between gap-4">
                  <div class="flex items-center gap-2 min-w-0">
                    @if ((lm.servingSide ?? 1) === 1) {
                      <span class="h-2.5 w-2.5 rounded-full bg-[#00DCE5] shrink-0"></span>
                    } @else {
                      <span class="h-2.5 w-2.5 shrink-0"></span>
                    }
                    <span class="font-bold text-sm sm:text-base truncate">{{ lm.player1Name }}</span>
                  </div>
                  <span class="font-mono text-2xl font-black text-[#00DCE5] tabular-nums">{{ lm.side1Points }}</span>
                </div>
                <div class="px-4 py-2.5 flex items-center justify-between gap-4">
                  <div class="flex items-center gap-2 min-w-0">
                    @if (lm.servingSide === 2) {
                      <span class="h-2.5 w-2.5 rounded-full bg-[#00DCE5] shrink-0"></span>
                    } @else {
                      <span class="h-2.5 w-2.5 shrink-0"></span>
                    }
                    <span class="font-bold text-sm sm:text-base truncate">{{ lm.player2Name }}</span>
                  </div>
                  <span class="font-mono text-2xl font-black text-[#00DCE5] tabular-nums">{{ lm.side2Points }}</span>
                </div>
              </div>
              @if (lm.scoreSummary) {
                <div class="bg-black/40 px-4 py-1 text-[11px] font-mono text-slate-300 flex items-center justify-between">
                  <span>Sets: {{ lm.scoreSummary }}</span>
                  @if (lm.shuttlesUsed) {
                    <span>Shuttles: {{ lm.shuttlesUsed }}</span>
                  }
                </div>
              }
            </div>
          }
        }
      </div>
    } @else {
      <!-- Multi-Court Arena TV Wallboard -->
      <div class="min-h-screen bg-[#041122] text-white p-5 sm:p-8 space-y-6">
        @if (data(); as d) {
          @if (!d.accessible || !d.tournament) {
            <div class="max-w-xl mx-auto rounded-2xl border border-amber-400/40 bg-amber-500/10 p-8 text-center space-y-2 mt-16">
              <app-tos-status-badge [label]="d.blockCode || 'UNAVAILABLE'" tone="warning" />
              <h1 class="text-2xl font-bold">Arena TV Display Unavailable</h1>
              <p class="text-sm text-slate-300">{{ d.blockMessage || 'Link expired or revoked.' }}</p>
            </div>
          } @else {
            <header class="rounded-2xl bg-gradient-to-r from-[#0B2D5B] to-[#0755FF] px-6 py-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p class="text-xs font-bold uppercase tracking-wider text-[#00DCE5]">
                  {{ d.tournament.organizationName }} · Arena Multi-Court Wallboard
                </p>
                <h1 class="text-2xl sm:text-3xl font-black">{{ d.tournament.name }}</h1>
              </div>
              <div class="flex items-center gap-3">
                <app-tos-status-badge [label]="sseConnected() ? 'LIVE SSE SYNC' : 'AUTO-REFRESH'" tone="live" />
                <span class="text-xs text-slate-200">{{ d.tournament.venueName || '' }}</span>
              </div>
            </header>

            @if (d.liveMatches.length === 0) {
              <div class="rounded-2xl border border-white/15 bg-white/5 p-10 text-center text-sm text-slate-300">
                Waiting for court scoring sessions to start…
              </div>
            } @else {
              <section class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                @for (lm of d.liveMatches; track lm.matchId) {
                  <div class="rounded-2xl border border-white/15 bg-[#0A1F3D] p-5 space-y-3 shadow-xl">
                    <div class="flex items-center justify-between text-xs">
                      <span class="font-bold text-[#00DCE5] uppercase tracking-wider">
                        {{ lm.courtName || 'Court Assigned' }} · {{ lm.matchCode }}
                      </span>
                      <app-tos-status-badge [label]="lm.status" [tone]="lm.status === 'IN_PROGRESS' ? 'live' : 'success'" />
                    </div>
                    <p class="text-xs text-slate-300">{{ lm.categoryName }} · {{ lm.roundName }}</p>

                    <div class="space-y-2 py-2 border-y border-white/10">
                      <div class="flex items-center justify-between gap-3">
                        <div class="flex items-center gap-2 min-w-0">
                          @if ((lm.servingSide ?? 1) === 1) {
                            <span class="h-2.5 w-2.5 rounded-full bg-[#00DCE5] shrink-0"></span>
                          }
                          <span class="text-lg font-bold truncate">{{ lm.player1Name }}</span>
                        </div>
                        <span class="font-mono text-3xl font-black text-[#00DCE5] tabular-nums">{{ lm.side1Points }}</span>
                      </div>
                      <div class="flex items-center justify-between gap-3">
                        <div class="flex items-center gap-2 min-w-0">
                          @if (lm.servingSide === 2) {
                            <span class="h-2.5 w-2.5 rounded-full bg-[#00DCE5] shrink-0"></span>
                          }
                          <span class="text-lg font-bold truncate">{{ lm.player2Name }}</span>
                        </div>
                        <span class="font-mono text-3xl font-black text-[#00DCE5] tabular-nums">{{ lm.side2Points }}</span>
                      </div>
                    </div>

                    <div class="flex items-center justify-between text-xs text-slate-300">
                      <span>Game {{ lm.currentGame }} @if (lm.shuttlesUsed) { · 🏸 {{ lm.shuttlesUsed }} }</span>
                      <span class="font-mono font-bold text-white">{{ lm.scoreSummary || 'In Progress' }}</span>
                    </div>
                  </div>
                }
              </section>
            }

            @if (onDeckMatches().length > 0) {
              <section class="rounded-2xl border border-white/15 bg-white/5 p-5 space-y-3">
                <h2 class="text-sm font-bold uppercase tracking-wider text-[#00DCE5]">On Deck / Up Next ({{ onDeckMatches().length }})</h2>
                <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                  @for (m of onDeckMatches().slice(0, 8); track m.matchId) {
                    <div class="rounded-xl bg-[#0A1F3D] border border-white/10 p-3 space-y-1">
                      <p class="font-bold text-[#00DCE5]">{{ m.matchCode }} · {{ m.courtName || 'Court TBA' }}</p>
                      <p class="font-semibold text-white truncate">{{ m.player1Name }} vs {{ m.player2Name }}</p>
                      <p class="text-[11px] text-slate-400">{{ m.categoryName }}</p>
                    </div>
                  }
                </div>
              </section>
            }
          }
        }
      </div>
    }
  `,
})
export class PublicLiveTvOverlayPage implements OnInit, OnDestroy {
  private readonly api = inject(PublicPortalApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly title = inject(Title);
  private readonly platformId = inject(PLATFORM_ID);

  protected readonly displayMode = signal<'tv' | 'overlay'>('tv');
  protected readonly chromaGreen = signal(false);
  protected readonly data = signal<TokenizedLiveScoringDto | null>(null);
  protected readonly sseConnected = signal(false);

  private token = '';
  private targetMatchCode = '';
  private es?: EventSource;
  private pollTimer?: ReturnType<typeof setInterval>;

  protected readonly featuredMatch = computed<PublicLiveMatchDto | null>(() => {
    const matches = this.data()?.liveMatches ?? [];
    if (matches.length === 0) return null;
    if (this.targetMatchCode) {
      const exact = matches.find((m) => m.matchCode.toLowerCase() === this.targetMatchCode.toLowerCase());
      if (exact) return exact;
    }
    return matches.find((m) => m.status === 'IN_PROGRESS') ?? matches[0];
  });

  protected readonly onDeckMatches = computed<PublicMatchDto[]>(() =>
    (this.data()?.matches ?? []).filter((m) => m.status === 'READY'),
  );

  ngOnInit(): void {
    this.token = this.route.snapshot.paramMap.get('token') ?? '';
    const mode = this.route.snapshot.data['displayMode'];
    if (mode === 'overlay') {
      this.displayMode.set('overlay');
      const chroma = this.route.snapshot.queryParamMap.get('chroma');
      if (chroma === '1' || chroma === 'true') this.chromaGreen.set(true);
      this.targetMatchCode = this.route.snapshot.queryParamMap.get('matchCode') ?? '';
    }

    this.refresh();
    if (isPlatformBrowser(this.platformId) && this.token) {
      this.es = new EventSource(this.api.getTokenizedLiveScoringStreamUrl(this.token));
      this.es.addEventListener('connected', () => this.sseConnected.set(true));
      this.es.addEventListener('score-update', () => this.refresh());
      this.pollTimer = setInterval(() => this.refresh(), 12000);
    }
  }

  ngOnDestroy(): void {
    this.es?.close();
    if (this.pollTimer) clearInterval(this.pollTimer);
  }

  private refresh(): void {
    if (!this.token) return;
    this.api.getTokenizedLiveScoring(this.token).subscribe({
      next: (res) => {
        this.data.set(res);
        if (res.tournament) {
          this.title.setTitle(`${res.tournament.name} — ${this.displayMode() === 'overlay' ? 'Stream Overlay' : 'Arena TV'}`);
        }
      },
      error: () => {
        this.data.set({
          accessible: false,
          blockCode: 'UNAVAILABLE',
          blockMessage: 'Live display unavailable.',
          startsAt: null,
          expiresAt: null,
          tournament: null,
          liveMatches: [],
          matches: [],
        });
      },
    });
  }
}
