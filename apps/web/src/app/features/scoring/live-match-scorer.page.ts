import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { StompRealtimeService, WsConnectionState } from '../../core/realtime/stomp-realtime.service';
import { ScoringApiService, ScoringSessionDto } from '../../core/scoring/scoring.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import {
  CelebrationBannerState,
  MaCelebrationOverlayComponent,
} from '../../shared/ui/ma-celebration-overlay.component';
import { MaCourtVisualizerComponent } from '../../shared/ui/ma-court-visualizer.component';
import { MaPlayerAvatarGroupComponent } from '../../shared/ui/ma-player-avatar-group.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-live-match-scorer-page',
  standalone: true,
  imports: [
    RouterLink,
    AdminLayoutComponent,
    TosStatusBadgeComponent,
    MaCourtVisualizerComponent,
    MaCelebrationOverlayComponent,
    MaPlayerAvatarGroupComponent,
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
                <button
                  type="button"
                  class="inline-flex items-center min-h-[44px] lg:min-h-0 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 px-3 py-1.5 font-semibold cursor-pointer"
                  (click)="soundEnabled.set(!soundEnabled())"
                >
                  {{ soundEnabled() ? '🔊 Sound On' : '🔇 Muted' }}
                </button>
                <a [routerLink]="['/app/tournaments', s.tournamentId, 'draws']" class="inline-flex items-center min-h-[44px] lg:min-h-0 rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 font-semibold">
                  Draws
                </a>
                <a
                  [href]="scoreSheetUrl(s.matchId, 'BLANK')"
                  download
                  class="inline-flex items-center min-h-[44px] lg:min-h-0 rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 font-semibold"
                >
                  Blank Score Sheet PDF
                </a>
                <a
                  [href]="scoreSheetUrl(s.matchId, 'AUTO')"
                  download
                  class="inline-flex items-center min-h-[44px] lg:min-h-0 rounded-lg bg-[#14B8A6] hover:bg-[#0D9488] px-3 py-1.5 font-bold text-white"
                >
                  ⬇ Download Score Sheet PDF
                </a>
                <a routerLink="/app/scoring" class="inline-flex items-center min-h-[44px] lg:min-h-0 rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 font-semibold">← Live Matches</a>
              </div>
            </div>
          </section>

          <!-- Centerpiece Scoreboard Strip -->
          <section class="rounded-2xl bg-[#06182F] text-white p-5 grid gap-4 md:grid-cols-12 items-center">
            <div class="md:col-span-4 flex items-center justify-center md:justify-start gap-3">
              <app-ma-player-avatar-group
                [players]="s.side1Players ?? []"
                [fallbackName]="s.player1Name"
                size="lg"
                [serving]="s.servingSide === 1"
                [activeMemberIndex]="s.servingSide === 1 ? s.serverMemberIndex : s.receiverMemberIndex"
              />
              <div class="text-left space-y-1 min-w-0">
                <div class="flex items-center gap-2">
                  @if (s.servingSide === 1) {
                    <span class="h-2.5 w-2.5 rounded-full bg-[#00DCE5] shrink-0" title="Serving"></span>
                  }
                  <h2 class="text-lg font-bold truncate">{{ s.player1Name }}</h2>
                </div>
                <p class="text-xs text-slate-300">
                  Games Won: {{ side1GamesWon() }}
                  @if (s.servingSide === 1) { · Serving ({{ s.serviceCourtSide }}) }
                </p>
              </div>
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

            <div class="md:col-span-4 flex items-center justify-center md:justify-end gap-3">
              <div class="text-right space-y-1 min-w-0">
                <div class="flex items-center justify-end gap-2">
                  <h2 class="text-lg font-bold truncate">{{ s.player2Name }}</h2>
                  @if (s.servingSide === 2) {
                    <span class="h-2.5 w-2.5 rounded-full bg-[#00DCE5] shrink-0" title="Serving"></span>
                  }
                </div>
                <p class="text-xs text-slate-300">
                  Games Won: {{ side2GamesWon() }}
                  @if (s.servingSide === 2) { · Serving ({{ s.serviceCourtSide }}) }
                </p>
              </div>
              <app-ma-player-avatar-group
                [players]="s.side2Players ?? []"
                [fallbackName]="s.player2Name"
                size="lg"
                [serving]="s.servingSide === 2"
                [activeMemberIndex]="s.servingSide === 2 ? s.serverMemberIndex : s.receiverMemberIndex"
              />
            </div>
          </section>

          <div class="grid gap-4 lg:grid-cols-12 items-start">
            <!-- Left: Interactive 3D/2D Badminton Court & Service Box Visualization -->
            <section class="min-w-0 lg:col-span-5 tos-card p-5 space-y-3">
              <app-ma-court-visualizer
                [player1Name]="s.player1Name"
                [player2Name]="s.player2Name"
                [side1Players]="s.side1Players ?? []"
                [side2Players]="s.side2Players ?? []"
                [servingSide]="s.servingSide"
                [serverMemberIndex]="s.serverMemberIndex"
                [receiverMemberIndex]="s.receiverMemberIndex"
                [serviceCourtSide]="s.serviceCourtSide"
                [currentGame]="s.currentGame"
                [doubles]="s.doubles"
              />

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
                      class="min-h-[76px] rounded-xl bg-[#0755FF] hover:bg-blue-700 disabled:opacity-50 text-white p-4 text-left cursor-pointer transition-colors flex items-center gap-3"
                      (click)="scorePoint(1)"
                    >
                      <app-ma-player-avatar-group
                        [players]="s.side1Players ?? []"
                        [fallbackName]="s.player1Name"
                        size="md"
                      />
                      <span class="min-w-0">
                        <span class="block text-xs opacity-80">+1 Point</span>
                        <span class="block text-lg font-bold truncate">{{ s.player1Name }}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      [disabled]="busy() || s.status !== 'IN_PROGRESS'"
                      class="min-h-[76px] rounded-xl bg-[#0F172A] hover:bg-slate-800 disabled:opacity-50 text-white p-4 text-left cursor-pointer transition-colors flex items-center gap-3"
                      (click)="scorePoint(2)"
                    >
                      <app-ma-player-avatar-group
                        [players]="s.side2Players ?? []"
                        [fallbackName]="s.player2Name"
                        size="md"
                      />
                      <span class="min-w-0">
                        <span class="block text-xs opacity-80">+1 Point</span>
                        <span class="block text-lg font-bold truncate">{{ s.player2Name }}</span>
                      </span>
                    </button>
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-3 text-xs pt-1">
                    <div class="flex flex-wrap gap-2">
                      <button type="button" [disabled]="busy() || s.status !== 'IN_PROGRESS'" class="tos-btn-secondary !min-h-[44px] px-3 py-2 cursor-pointer" (click)="sendCommand('UNDO')">
                        ↺ Undo Point
                      </button>
                      <button type="button" [disabled]="busy() || s.status !== 'IN_PROGRESS'" class="tos-btn-secondary !min-h-[44px] px-3 py-2 cursor-pointer" (click)="sendCommand('SWAP_SERVER')">
                        ⇄ Swap Server
                      </button>
                      @if (s.intervalActive) {
                        <button type="button" [disabled]="busy()" class="rounded-lg bg-emerald-600 text-white min-h-[44px] px-3 py-2 font-semibold cursor-pointer" (click)="sendCommand('RESUME_INTERVAL')">
                          Resume Play
                        </button>
                      }
                      <button type="button" [disabled]="busy() || s.status !== 'IN_PROGRESS'" class="rounded-lg border border-red-300 bg-red-50 text-red-700 min-h-[44px] px-3 py-2 font-semibold cursor-pointer" (click)="retire(1)">
                        Declare Side 1 Winner (Ret.)
                      </button>
                    </div>
                    <div class="flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5">
                      <span class="font-semibold text-[#334155]">🏸 Shuttles: <strong>{{ s.shuttlesUsed }}</strong></span>
                      <button type="button" class="rounded bg-white border border-[#CBD5E1] min-h-[40px] min-w-[40px] lg:min-h-[28px] lg:min-w-[28px] font-bold cursor-pointer" (click)="adjustShuttle(-1)">-</button>
                      <button type="button" class="rounded bg-[#0755FF] text-white min-h-[40px] min-w-[40px] lg:min-h-[28px] lg:min-w-[28px] font-bold cursor-pointer" (click)="adjustShuttle(1)">+</button>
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
      <app-ma-celebration-overlay [state]="celebration()" (dismiss)="celebration.set(null)" />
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
  protected readonly soundEnabled = signal(true);
  protected readonly celebration = signal<CelebrationBannerState | null>(null);
  private readonly celebratedGames = new Set<number>();
  private celebratedMatch = false;
  private celebrationTimer?: ReturnType<typeof setTimeout>;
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

  protected scoreSheetUrl(matchId: string, mode: 'AUTO' | 'BLANK' | 'COMPLETED'): string {
    const orgId = this.auth.activeOrganization()?.id ?? '';
    return this.api.getScoreSheetPdfUrl(orgId, matchId, mode);
  }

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
    if (this.celebrationTimer) clearTimeout(this.celebrationTimer);
    if (typeof window !== 'undefined' && this.onlineHandler) {
      window.removeEventListener('online', this.onlineHandler);
    }
  }

  private bindSession(orgId: string, s: ScoringSessionDto): void {
    this.session.set(s);
    for (const g of s.games) {
      if (g.winnerSlot != null) this.celebratedGames.add(g.gameNumber);
    }
    if (s.status === 'COMPLETED') {
      this.celebratedMatch = true;
    }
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
          if (commandType === 'UNDO') {
            this.syncCelebrationStateAfterUndo(updated);
          } else if (commandType === 'POINT' || commandType === 'RETIRE') {
            this.evaluateVictoryCelebration(updated);
          }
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

  private syncCelebrationStateAfterUndo(updated: ScoringSessionDto): void {
    this.celebration.set(null);
    for (const g of updated.games) {
      if (g.winnerSlot == null) this.celebratedGames.delete(g.gameNumber);
    }
    if (updated.status !== 'COMPLETED') {
      this.celebratedMatch = false;
    }
  }

  private evaluateVictoryCelebration(updated: ScoringSessionDto): void {
    const completedSet = updated.games.find(
      (g) => g.winnerSlot != null && !this.celebratedGames.has(g.gameNumber),
    );
    if (completedSet) {
      this.celebratedGames.add(completedSet.gameNumber);
    }

    if (updated.status === 'COMPLETED' && !this.celebratedMatch) {
      this.celebratedMatch = true;
      const s1Wins = updated.games.filter((g) => g.winnerSlot === 1).length;
      const s2Wins = updated.games.filter((g) => g.winnerSlot === 2).length;
      const s1Won = s1Wins >= s2Wins;
      if (this.celebrationTimer) clearTimeout(this.celebrationTimer);
      this.celebration.set({
        kind: 'MATCH',
        title: 'Congratulations, Champion!',
        subtitle: 'Match Won · Bracket Progressed',
        winnerName: s1Won ? updated.player1Name : updated.player2Name,
        opponentName: s1Won ? updated.player2Name : updated.player1Name,
        scoreText: updated.scoreSummary || `${s1Wins}–${s2Wins}`,
        categoryName: `${updated.categoryName} · ${updated.roundName}`,
      });
      this.playCelebrationChime(true);
      return;
    }

    if (completedSet) {
      const winnerName = completedSet.winnerSlot === 1 ? updated.player1Name : updated.player2Name;
      if (this.celebrationTimer) clearTimeout(this.celebrationTimer);
      this.celebration.set({
        kind: 'SET',
        title: 'Congratulations! Set Won!',
        subtitle: `Game ${completedSet.gameNumber}`,
        winnerName,
        scoreText: `${completedSet.side1Points} – ${completedSet.side2Points}`,
      });
      this.playCelebrationChime(false);
      this.celebrationTimer = setTimeout(() => {
        if (this.celebration()?.kind === 'SET') {
          this.celebration.set(null);
        }
      }, 4500);
    }
  }

  private playCelebrationChime(isMatch: boolean): void {
    if (!this.soundEnabled() || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const notes = isMatch ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        const start = ctx.currentTime + idx * 0.09;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.3);
      });
    } catch {
      // Audio playback blocked by browser autoplay policy or headless environment
    }
  }
}
