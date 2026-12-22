import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { StompRealtimeService, WsConnectionState } from '../../core/realtime/stomp-realtime.service';
import { ScoringApiService, ScoringSessionDto } from '../../core/scoring/scoring.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-live-match-scorer-page',
  standalone: true,
  imports: [
    RouterLink,
    AdminLayoutComponent,
    TosStatusBadgeComponent,
  ],
  template: `
    <app-admin-layout
      [headerTitle]="mode() === 'display' ? 'Court Scoreboard Display' : 'Live Match Scorer'"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      @if (session(); as s) {
        <div class="max-w-7xl mx-auto space-y-5">
          <!-- Top Header + Realtime Connection Badge matching 031/043/036 -->
          <section class="rounded-2xl bg-gradient-to-r from-[#06182F] via-[#0B2D5B] to-[#0755FF] text-white p-5 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p class="text-xs text-[#00DCE5] font-semibold">
                  {{ s.categoryName }} · {{ s.roundName }} · {{ s.courtName || 'Assigned Court' }}
                  @if (s.doubles) { · DOUBLES } @else { · SINGLES }
                </p>
                <h1 class="text-2xl font-bold">{{ s.matchCode }} — {{ s.player1Name }} vs {{ s.player2Name }}</h1>
              </div>
              <div class="flex flex-wrap items-center gap-2 text-xs">
                <span class="rounded-full px-3 py-1 font-bold"
                      [class]="wsState() === 'CONNECTED' ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40' : 'bg-amber-500/20 text-amber-200 border border-amber-400/40'">
                  WS: {{ wsState() }} · v{{ s.version }}
                </span>
                @if (offlineQueueCount() > 0) {
                  <button type="button" class="rounded-full bg-amber-400 text-black px-3 py-1 font-bold cursor-pointer" (click)="flushOfflineQueue()">
                    Queued Offline ({{ offlineQueueCount() }}) · Sync Now
                  </button>
                }
                <app-tos-status-badge [label]="s.status" [tone]="s.status === 'IN_PROGRESS' ? 'live' : 'success'" />
                <a routerLink="/app/scoring" class="rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 font-semibold">← Live Matches</a>
              </div>
            </div>
          </section>

          <!-- Centerpiece Scoreboard Strip -->
          <section class="rounded-2xl bg-[#06182F] text-white p-5 grid gap-4 md:grid-cols-12 items-center">
            <div class="md:col-span-4 text-center md:text-left space-y-1">
              <div class="flex items-center justify-center md:justify-start gap-2">
                @if (s.servingSide === 1) {
                  <span class="h-3 w-3 rounded-full bg-[#00DCE5]" title="Serving"></span>
                }
                <h2 class="text-lg font-bold">{{ s.player1Name }}</h2>
              </div>
              <p class="text-xs text-slate-300">
                Games Won: {{ side1GamesWon() }}
                @if (s.servingSide === 1) { · Serving ({{ s.serviceCourtSide }}) }
              </p>
            </div>

            <div class="md:col-span-4 flex items-center justify-center gap-4">
              <div class="rounded-xl bg-[#0755FF] px-6 py-3 text-4xl font-black tabular-nums">{{ curGame()?.side1Points ?? 0 }}</div>
              <div class="text-center">
                <p class="text-[11px] font-bold uppercase text-[#00DCE5]">Game {{ s.currentGame }}</p>
                <p class="text-xs text-slate-300">Best of {{ s.bestOfGames }} ({{ s.pointsToWin }})</p>
                @if (s.deuce) { <span class="inline-block mt-1 rounded bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-black">DEUCE</span> }
                @if (s.gamePoint) { <span class="inline-block mt-1 rounded bg-emerald-400 px-2 py-0.5 text-[10px] font-bold text-black">GAME POINT</span> }
                @if (s.intervalActive) { <span class="inline-block mt-1 rounded bg-cyan-400 px-2 py-0.5 text-[10px] font-bold text-black">INTERVAL ({{ s.intervalAtPoints }})</span> }
              </div>
              <div class="rounded-xl bg-[#1E293B] px-6 py-3 text-4xl font-black tabular-nums">{{ curGame()?.side2Points ?? 0 }}</div>
            </div>

            <div class="md:col-span-4 text-center md:text-right space-y-1">
              <div class="flex items-center justify-center md:justify-end gap-2">
                <h2 class="text-lg font-bold">{{ s.player2Name }}</h2>
                @if (s.servingSide === 2) {
                  <span class="h-3 w-3 rounded-full bg-[#00DCE5]" title="Serving"></span>
                }
              </div>
              <p class="text-xs text-slate-300">
                Games Won: {{ side2GamesWon() }}
                @if (s.servingSide === 2) { · Serving ({{ s.serviceCourtSide }}) }
              </p>
            </div>
          </section>

          <div class="grid gap-4 lg:grid-cols-12 items-start">
            <!-- Left: SVG Badminton Court & Service Box Visualization matching 031 / 043 -->
            <section class="min-w-0 lg:col-span-5 tos-card p-5 space-y-3">
              <h2 class="text-sm font-bold text-[#0F172A]">Live Court Positions</h2>
              <svg viewBox="0 0 360 200" class="w-full rounded-xl bg-emerald-700 border-2 border-emerald-900">
                <rect x="20" y="20" width="320" height="160" fill="none" stroke="white" stroke-width="2" />
                <!-- Center net -->
                <line x1="180" y1="15" x2="180" y2="185" stroke="#E2E8F0" stroke-width="3" stroke-dasharray="4 3" />
                <!-- Service lines -->
                <line x1="20" y1="100" x2="340" y2="100" stroke="white" stroke-width="1.5" />
                <line x1="125" y1="20" x2="125" y2="180" stroke="white" stroke-width="1.5" />
                <line x1="235" y1="20" x2="235" y2="180" stroke="white" stroke-width="1.5" />

                <!-- Highlight active server quadrant -->
                @if (s.servingSide === 1) {
                  <rect
                    [attr.x]="22"
                    [attr.y]="s.serviceCourtSide === 'RIGHT' ? 102 : 22"
                    width="100"
                    height="76"
                    fill="#00DCE5"
                    opacity="0.35"
                    rx="4"
                  />
                } @else {
                  <rect
                    [attr.x]="237"
                    [attr.y]="s.serviceCourtSide === 'RIGHT' ? 22 : 102"
                    width="100"
                    height="76"
                    fill="#00DCE5"
                    opacity="0.35"
                    rx="4"
                  />
                }

                <text x="72" y="18" fill="white" font-size="10" font-weight="bold" text-anchor="middle">{{ s.player1Name }}</text>
                <text x="288" y="18" fill="white" font-size="10" font-weight="bold" text-anchor="middle">{{ s.player2Name }}</text>
                <text x="180" y="196" fill="#A7F3D0" font-size="10" font-weight="bold" text-anchor="middle">
                  Server: Side {{ s.servingSide }} · {{ s.serviceCourtSide }} Court
                </text>
              </svg>

              <!-- Game-by-game score breakdown -->
              <div class="grid grid-cols-3 gap-2 pt-2">
                @for (g of s.games; track g.gameNumber) {
                  <div class="rounded-lg border border-[#E2E8F0] p-2.5 text-center text-xs"
                       [class]="g.gameNumber === s.currentGame ? 'border-[#0755FF] bg-blue-50' : 'bg-[#F8FAFC]'">
                    <p class="font-semibold text-[#64748B]">Game {{ g.gameNumber }}</p>
                    <p class="text-base font-black text-[#0F172A] tabular-nums">{{ g.side1Points }} – {{ g.side2Points }}</p>
                  </div>
                }
              </div>
            </section>

            <!-- Center / Right: Touch-Friendly Umpire Score Controls & Event Feed matching 036 -->
            <section class="min-w-0 lg:col-span-7 space-y-4">
              @if (mode() !== 'display') {
                <div class="tos-card p-5 space-y-4">
                  <h2 class="text-base font-bold text-[#0F172A]">Umpire Point Controls</h2>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      [disabled]="busy() || s.status !== 'IN_PROGRESS'"
                      class="min-h-[76px] rounded-xl bg-[#0755FF] hover:bg-blue-700 disabled:opacity-50 text-white p-4 text-left cursor-pointer transition-colors"
                      (click)="scorePoint(1)"
                    >
                      <span class="block text-xs opacity-80">+1 Point</span>
                      <span class="block text-lg font-bold">{{ s.player1Name }}</span>
                    </button>
                    <button
                      type="button"
                      [disabled]="busy() || s.status !== 'IN_PROGRESS'"
                      class="min-h-[76px] rounded-xl bg-[#0F172A] hover:bg-slate-800 disabled:opacity-50 text-white p-4 text-left cursor-pointer transition-colors"
                      (click)="scorePoint(2)"
                    >
                      <span class="block text-xs opacity-80">+1 Point</span>
                      <span class="block text-lg font-bold">{{ s.player2Name }}</span>
                    </button>
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div class="flex flex-wrap gap-2">
                      <button type="button" [disabled]="busy() || s.status !== 'IN_PROGRESS'" class="tos-btn-secondary px-3 py-2 cursor-pointer" (click)="sendCommand('UNDO')">
                        ↺ Undo Point
                      </button>
                      <button type="button" [disabled]="busy() || s.status !== 'IN_PROGRESS'" class="tos-btn-secondary px-3 py-2 cursor-pointer" (click)="sendCommand('SWAP_SERVER')">
                        ⇄ Swap Server
                      </button>
                      @if (s.intervalActive) {
                        <button type="button" [disabled]="busy()" class="rounded-lg bg-emerald-600 text-white px-3 py-2 font-semibold cursor-pointer" (click)="sendCommand('RESUME_INTERVAL')">
                          Resume Play
                        </button>
                      }
                      <button type="button" [disabled]="busy() || s.status !== 'IN_PROGRESS'" class="rounded-lg border border-red-300 bg-red-50 text-red-700 px-3 py-2 font-semibold cursor-pointer" (click)="retire(1)">
                        Declare Side 1 Winner (Ret.)
                      </button>
                    </div>
                    <div class="flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1">
                      <span class="font-semibold text-[#334155]">🏸 Shuttles: <strong>{{ s.shuttlesUsed }}</strong></span>
                      <button type="button" class="rounded bg-white border border-[#CBD5E1] px-2 py-0.5 font-bold cursor-pointer" (click)="adjustShuttle(-1)">-</button>
                      <button type="button" class="rounded bg-[#0755FF] text-white px-2 py-0.5 font-bold cursor-pointer" (click)="adjustShuttle(1)">+</button>
                    </div>
                  </div>
                </div>
              }

              <div class="tos-card p-5 space-y-3">
                <h2 class="text-sm font-bold text-[#0F172A]">Match Timeline ({{ s.recentEvents.length }} recent events)</h2>
                @if (s.recentEvents.length === 0) {
                  <p class="text-xs text-[#64748B]">Match initialized at 0–0. Score first rally above.</p>
                } @else {
                  <div class="divide-y divide-[#F1F5F9] text-xs max-h-64 overflow-y-auto">
                    @for (ev of s.recentEvents; track ev.id) {
                      <div class="py-2 flex items-center justify-between gap-3">
                        <span class="font-mono font-bold text-[#0755FF]">#{{ ev.sequenceNumber }} · G{{ ev.gameNumber }}</span>
                        <span class="font-semibold text-[#0F172A]">
                          {{ ev.commandType }}{{ ev.side ? ' (Side ' + ev.side + ')' : '' }}
                        </span>
                        <span class="font-mono font-bold">{{ ev.side1Score }} – {{ ev.side2Score }}</span>
                      </div>
                    }
                  </div>
                }
              </div>
            </section>
          </div>
        </div>
      }
    </app-admin-layout>
  `,
})
export class LiveMatchScorerPage implements OnInit, OnDestroy {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(ScoringApiService);
  private readonly stomp = inject(StompRealtimeService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(TosToastService);

  protected readonly session = signal<ScoringSessionDto | null>(null);
  protected readonly wsState = signal<WsConnectionState>('DISCONNECTED');
  protected readonly busy = signal(false);
  protected readonly mode = signal<'scorer' | 'umpire' | 'display'>('scorer');
  protected readonly offlineQueueCount = signal(0);
  private unsubWs?: () => void;
  private onlineHandler?: () => void;

  protected readonly curGame = computed(() => {
    const s = this.session();
    if (!s) return null;
    return s.games.find((g) => g.gameNumber === s.currentGame) ?? s.games[s.games.length - 1] ?? null;
  });

  protected readonly side1GamesWon = computed(
    () => (this.session()?.games ?? []).filter((g) => g.winnerSlot === 1).length,
  );
  protected readonly side2GamesWon = computed(
    () => (this.session()?.games ?? []).filter((g) => g.winnerSlot === 2).length,
  );

  ngOnInit(): void {
    const m = this.route.snapshot.data['mode'];
    if (m === 'umpire' || m === 'display') this.mode.set(m);

    const orgId = this.auth.activeOrganization()?.id;
    const matchId = this.route.snapshot.paramMap.get('matchId');
    const courtId = this.route.snapshot.paramMap.get('courtId');
    if (!orgId) return;

    if (matchId) {
      this.syncOfflineCount(matchId);
      if (typeof window !== 'undefined') {
        this.onlineHandler = () => this.flushOfflineQueue();
        window.addEventListener('online', this.onlineHandler);
      }
      this.api.getSession(orgId, matchId).subscribe({
        next: (s) => this.bindSession(orgId, s),
        error: () => this.api.startSession(orgId, matchId).subscribe((s) => this.bindSession(orgId, s)),
      });
    } else if (courtId) {
      this.api.getCourtDisplay(orgId, courtId).subscribe((s) => this.bindSession(orgId, s));
    }
  }

  ngOnDestroy(): void {
    this.unsubWs?.();
    if (typeof window !== 'undefined' && this.onlineHandler) {
      window.removeEventListener('online', this.onlineHandler);
    }
  }

  private bindSession(orgId: string, s: ScoringSessionDto): void {
    this.session.set(s);
    if (!this.unsubWs) {
      this.unsubWs = this.stomp.subscribe<ScoringSessionDto>(
        `/topic/org/${orgId}/matches/${s.matchId}/scoring`,
        (incoming) => {
          const cur = this.session();
          if (cur && incoming.version > cur.version + 1) {
            this.api.getSession(orgId, s.matchId).subscribe((fresh) => this.session.set(fresh));
          } else {
            this.session.set(incoming);
          }
        },
        (st) => this.wsState.set(st),
      );
    }
  }

  protected scorePoint(side: 1 | 2): void {
    this.sendCommand('POINT', side);
  }

  protected retire(winnerSide: 1 | 2): void {
    this.sendCommand('RETIRE', winnerSide, 'Medical retirement');
  }

  protected adjustShuttle(delta: number): void {
    const orgId = this.auth.activeOrganization()?.id;
    const cur = this.session();
    if (!orgId || !cur) return;
    this.api.adjustShuttleCount(orgId, cur.matchId, delta).subscribe({
      next: (updated) => this.session.set(updated),
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Shuttle count update failed.', tone: 'error' }),
    });
  }

  protected flushOfflineQueue(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const cur = this.session();
    if (!orgId || !cur || typeof window === 'undefined') return;
    const queue = this.readQueue(cur.matchId);
    if (queue.length === 0) return;

    const next = queue[0];
    this.busy.set(true);
    this.api
      .applyCommand(orgId, cur.matchId, {
        clientEventId: next.clientEventId,
        expectedVersion: cur.version,
        commandType: next.commandType,
        side: next.side,
        reason: next.reason,
      })
      .subscribe({
        next: (updated) => {
          this.session.set(updated);
          const rest = queue.slice(1);
          this.writeQueue(cur.matchId, rest);
          this.busy.set(false);
          if (rest.length > 0) {
            this.flushOfflineQueue();
          } else {
            this.toast.show({ title: 'Offline score commands synced cleanly.', tone: 'success' });
          }
        },
        error: () => {
          this.busy.set(false);
        },
      });
  }

  protected sendCommand(
    commandType: 'POINT' | 'UNDO' | 'SWAP_SERVER' | 'RESUME_INTERVAL' | 'RETIRE',
    side?: number,
    reason?: string,
  ): void {
    const orgId = this.auth.activeOrganization()?.id;
    const cur = this.session();
    if (!orgId || !cur) return;

    const clientEventId = crypto.randomUUID();
    this.busy.set(true);
    this.api
      .applyCommand(orgId, cur.matchId, {
        clientEventId,
        expectedVersion: cur.version,
        commandType,
        side,
        reason,
      })
      .subscribe({
        next: (updated) => {
          this.session.set(updated);
          this.busy.set(false);
          if (updated.status === 'COMPLETED') {
            this.toast.show({ title: `Match completed (${updated.scoreSummary})! Bracket advanced.`, tone: 'success' });
          }
        },
        error: (err) => {
          this.busy.set(false);
          if (err?.status === 0 && typeof window !== 'undefined') {
            const q = this.readQueue(cur.matchId);
            q.push({ clientEventId, commandType, side, reason });
            this.writeQueue(cur.matchId, q);
            this.toast.show({ title: 'Offline detected — score queued locally for sync.', tone: 'warning' });
            return;
          }
          this.toast.show({ title: err?.error?.detail ?? 'Scoring command rejected.', tone: 'error' });
          this.api.getSession(orgId, cur.matchId).subscribe((fresh) => this.session.set(fresh));
        },
      });
  }

  private queueKey(matchId: string): string {
    return `tos_offline_score_queue_${matchId}`;
  }

  private readQueue(matchId: string): { clientEventId: string; commandType: 'POINT' | 'UNDO' | 'SWAP_SERVER' | 'RESUME_INTERVAL' | 'RETIRE'; side?: number; reason?: string }[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(this.queueKey(matchId));
      return raw ? (JSON.parse(raw) as []) : [];
    } catch {
      return [];
    }
  }

  private writeQueue(matchId: string, q: unknown[]): void {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(this.queueKey(matchId), JSON.stringify(q));
    this.offlineQueueCount.set(q.length);
  }

  private syncOfflineCount(matchId: string): void {
    this.offlineQueueCount.set(this.readQueue(matchId).length);
  }
}
