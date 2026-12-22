import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import {
  CommandCenterDto,
  MatchOpsApiService,
  OpsMatchDto,
} from '../../core/operations/match-ops.service';
import { CheckInApiService } from '../../core/players/check-in.service';
import { StompRealtimeService, WsConnectionState } from '../../core/realtime/stomp-realtime.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosKpiCardComponent } from '../../shared/ui/tos-kpi-card.component';
import { TosModalShellComponent } from '../../shared/ui/tos-modal.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-match-command-center-page',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    AdminLayoutComponent,
    TosKpiCardComponent,
    TosStatusBadgeComponent,
    TosModalShellComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Match Operations"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      @if (board(); as b) {
        <div class="max-w-7xl mx-auto space-y-5">
          <!-- Command Center Banner matching 017-match-operations-command-center.png -->
          <section class="rounded-2xl bg-gradient-to-r from-[#06182F] via-[#0B2D5B] to-[#0755FF] text-white p-5 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p class="text-xs text-[#00DCE5] font-semibold">
                  {{ b.tournamentName }} · Live Command Center · WS: {{ wsState() }}
                </p>
                <h1 class="text-2xl font-bold">Match Operations &amp; Court Control</h1>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <a [routerLink]="['/app/tournaments', b.tournamentId, 'operations', 'matches']" class="rounded-lg bg-white text-[#06182F] hover:bg-slate-100 px-3.5 py-2 text-xs font-bold">
                  Full Match Operations List →
                </a>
                <a [routerLink]="['/app/tournaments', b.tournamentId, 'overview']" class="rounded-lg bg-white/15 hover:bg-white/25 px-3 py-2 text-xs font-semibold">
                  ← Overview
                </a>
              </div>
            </div>
          </section>

          <!-- KPI Strip matching 017 / 025 -->
          <section class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <app-tos-kpi-card label="Total Matches" [value]="b.totalMatches" tone="blue"><span kpiIcon>🏸</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Queued / Ready" [value]="b.queuedCount" tone="purple"><span kpiIcon>⏳</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Called" [value]="b.calledCount" tone="amber"><span kpiIcon>📣</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Live / Warmup" [value]="b.liveCount" tone="cyan"><span kpiIcon>🔴</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Completed" [value]="b.completedCount" tone="green"><span kpiIcon>✓</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Incidents" [value]="b.incidentCount" tone="red"><span kpiIcon>⚠</span></app-tos-kpi-card>
          </section>

          <div class="grid gap-4 lg:grid-cols-12 items-start">
            <!-- Left: Live Court Occupancy Board (7 cols) -->
            <section class="min-w-0 lg:col-span-7 space-y-4">
              <div class="tos-card p-5 space-y-4">
                <h2 class="text-base font-bold text-[#0F172A]">Court Occupancy Board</h2>
                @if (b.courts.length === 0) {
                  <p class="text-xs text-[#64748B]">Configure venues and courts first to call matches onto courts.</p>
                } @else {
                  <div class="grid gap-3 sm:grid-cols-2">
                    @for (c of b.courts; track c.courtId) {
                      <div class="rounded-xl border p-4 space-y-2.5"
                           [class]="c.occupyingMatchId ? 'border-blue-300 bg-blue-50/50' : 'border-[#E2E8F0] bg-[#F8FAFC]'">
                        <div class="flex items-center justify-between">
                          <div>
                            <p class="text-sm font-bold text-[#0F172A]">{{ c.courtName }}</p>
                            <p class="text-[11px] text-[#64748B]">{{ c.hallName || 'Main Arena' }}</p>
                          </div>
                          <app-tos-status-badge
                            [label]="c.occupyingMatchId ? c.occupyingState : 'FREE'"
                            [tone]="c.occupyingMatchId ? 'live' : 'success'"
                          />
                        </div>
                        @if (c.occupyingMatchId) {
                          <div class="rounded-lg bg-white border border-blue-200 p-2.5 text-xs space-y-1">
                            <p class="font-bold text-[#0755FF]">{{ c.occupyingMatchCode }}</p>
                            <p class="font-semibold text-[#0F172A]">{{ c.participantSummary }}</p>
                          </div>
                        } @else {
                          <p class="text-xs text-[#64748B] py-2">Court ready for next match call.</p>
                        }
                      </div>
                    }
                  </div>
                }
              </div>

              <!-- Queue & Check-In Actions -->
              <div class="tos-card p-5 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <h2 class="text-base font-bold text-[#0F172A]">Match Call Queue ({{ filteredMatches().length }})</h2>
                  <select [(ngModel)]="stateFilter" class="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-semibold">
                    <option value="">All States</option>
                    <option value="QUEUED">Queued</option>
                    <option value="CHECKED_IN">Checked In</option>
                    <option value="CALLED">Called</option>
                    <option value="IN_WARMUP">In Warmup</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                </div>

                <div class="space-y-2.5">
                  @for (m of filteredMatches(); track m.matchId) {
                    <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span class="text-xs font-bold text-[#0755FF]">{{ m.matchCode }} · {{ m.categoryCode }} ({{ m.roundName }})</span>
                          <p class="text-sm font-bold text-[#0F172A]">{{ m.player1Name }} vs {{ m.player2Name }}</p>
                          @if (m.courtName) {
                            <p class="text-[11px] text-[#64748B]">Court: {{ m.courtName }} @if (m.umpireName) { · Umpire: {{ m.umpireName }} }</p>
                          }
                          @if (restLabel(m.player1RestEndsAt); as r1) {
                            <span class="inline-block mt-1 mr-1 rounded bg-amber-100 text-amber-900 px-2 py-0.5 text-[10px] font-bold">
                              ⏳ {{ m.player1Name }} rest: {{ r1 }} ({{ m.player1RestingMatchCode }})
                            </span>
                          }
                          @if (restLabel(m.player2RestEndsAt); as r2) {
                            <span class="inline-block mt-1 rounded bg-amber-100 text-amber-900 px-2 py-0.5 text-[10px] font-bold">
                              ⏳ {{ m.player2Name }} rest: {{ r2 }} ({{ m.player2RestingMatchCode }})
                            </span>
                          }
                        </div>
                        <app-tos-status-badge
                          [label]="m.opsState"
                          [tone]="m.opsState === 'COMPLETED' || m.opsState === 'WALKOVER' ? 'success' : m.opsState === 'CALLED' || m.opsState === 'IN_WARMUP' || m.opsState === 'LIVE' ? 'live' : 'neutral'"
                        />
                      </div>

                      <div class="flex flex-wrap items-center gap-2 text-xs">
                        <button type="button" class="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 font-semibold hover:bg-slate-50 cursor-pointer" (click)="toggleCheckIn(m)">
                          {{ m.player1CheckedIn && m.player2CheckedIn ? '✓ Both Checked In' : 'Check In Both' }}
                        </button>
                        <button type="button" class="rounded bg-[#0755FF] text-white px-2.5 py-1 font-semibold hover:bg-blue-700 cursor-pointer" (click)="openCallModal(m)">
                          Call to Court
                        </button>
                        @if (m.opsState === 'CALLED') {
                          <button type="button" class="rounded bg-amber-500 text-white px-2.5 py-1 font-semibold hover:bg-amber-600 cursor-pointer" (click)="startWarmup(m)">
                            Start Warmup
                          </button>
                        }
                        <a
                          [href]="whatsappCallUrl(m)"
                          target="_blank"
                          rel="noopener"
                          class="rounded border border-emerald-300 bg-emerald-50 text-emerald-800 px-2.5 py-1 font-semibold hover:bg-emerald-100"
                        >
                          WhatsApp Call ↗
                        </a>
                        <button
                          type="button"
                          class="rounded border border-blue-200 bg-blue-50 text-[#0755FF] px-2.5 py-1 font-semibold hover:bg-blue-100 cursor-pointer"
                          (click)="createMatchCheckInQr(m)"
                        >
                          Match Check-In QR
                        </button>
                        <button type="button" class="rounded border border-red-300 bg-red-50 text-red-700 px-2.5 py-1 font-semibold hover:bg-red-100 cursor-pointer" (click)="openOutcomeModal(m)">
                          Walkover / Retire
                        </button>
                        <button type="button" class="rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold hover:bg-slate-50 cursor-pointer" (click)="openIncidentModal(m)">
                          + Incident
                        </button>
                      </div>
                    </div>
                  }
                </div>
              </div>
            </section>

            <!-- Right: Incidents & Delays Feed (5 cols) -->
            <aside class="min-w-0 lg:col-span-5 space-y-4">
              <div class="tos-card p-5 space-y-3">
                <h2 class="text-base font-bold text-[#0F172A]">Operational Incidents Log ({{ b.incidents.length }})</h2>
                @if (b.incidents.length === 0) {
                  <p class="text-xs text-[#64748B]">No incidents or protests recorded yet.</p>
                } @else {
                  <div class="space-y-2.5">
                    @for (inc of b.incidents; track inc.id) {
                      <div class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs space-y-1">
                        <div class="flex items-center justify-between font-bold text-amber-900">
                          <span>{{ inc.matchCode }} · {{ inc.incidentType }}</span>
                          <app-tos-status-badge [label]="inc.severity" tone="warning" />
                        </div>
                        <p class="text-amber-800">{{ inc.description }}</p>
                      </div>
                    }
                  </div>
                }
              </div>
            </aside>
          </div>
        </div>
      }

      <!-- Call to Court Modal -->
      <app-tos-modal-shell [open]="callModalOpen()" title="Call Match to Court" subtitle="Assign available court and optional chair umpire" (closed)="callModalOpen.set(false)">
        <form [formGroup]="callForm" (ngSubmit)="submitCall()" class="space-y-3 text-sm">
          <div>
            <label for="ops-call-court" class="block text-xs font-semibold text-[#334155] mb-1">Target Court</label>
            <select id="ops-call-court" formControlName="courtId" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm">
              @for (c of board()?.courts ?? []; track c.courtId) {
                <option [value]="c.courtId">{{ c.courtName }} ({{ c.occupyingMatchId ? 'Occupied' : 'Free' }})</option>
              }
            </select>
          </div>
          <div>
            <label for="ops-call-umpire" class="block text-xs font-semibold text-[#334155] mb-1">Chair Umpire</label>
            <input id="ops-call-umpire" type="text" formControlName="umpireName" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" placeholder="e.g. R. Krishnan" />
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="tos-btn-secondary text-xs px-3 py-2 cursor-pointer" (click)="callModalOpen.set(false)">Cancel</button>
            <button type="submit" [disabled]="callForm.invalid" class="tos-btn-primary text-xs px-4 py-2 cursor-pointer">Call Match</button>
          </div>
        </form>
      </app-tos-modal-shell>

      <!-- Exceptional Outcome Modal -->
      <app-tos-modal-shell [open]="outcomeModalOpen()" title="Record Exceptional Outcome" subtitle="Triggers bracket winner propagation and releases court" (closed)="outcomeModalOpen.set(false)">
        <form [formGroup]="outcomeForm" (ngSubmit)="submitOutcome()" class="space-y-3 text-sm">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="ops-out-type" class="block text-xs font-semibold text-[#334155] mb-1">Outcome Type</label>
              <select id="ops-out-type" formControlName="outcomeType" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm">
                <option value="WALKOVER">Walkover</option>
                <option value="RETIREMENT">Retirement</option>
                <option value="DISQUALIFICATION">Disqualification</option>
                <option value="ABANDONMENT">Abandonment (No winner)</option>
              </select>
            </div>
            <div>
              <label for="ops-out-slot" class="block text-xs font-semibold text-[#334155] mb-1">Advancing Slot</label>
              <select id="ops-out-slot" formControlName="winnerSlot" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm">
                <option [ngValue]="1">Slot 1 ({{ activeMatch()?.player1Name }})</option>
                <option [ngValue]="2">Slot 2 ({{ activeMatch()?.player2Name }})</option>
              </select>
            </div>
          </div>
          <div>
            <label for="ops-out-reason" class="block text-xs font-semibold text-[#334155] mb-1">Official Reason</label>
            <input id="ops-out-reason" type="text" formControlName="reason" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" placeholder="Medical retirement / No-show after grace period" />
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="tos-btn-secondary text-xs px-3 py-2 cursor-pointer" (click)="outcomeModalOpen.set(false)">Cancel</button>
            <button type="submit" [disabled]="outcomeForm.invalid" class="tos-btn-primary text-xs px-4 py-2 cursor-pointer">Confirm Outcome</button>
          </div>
        </form>
      </app-tos-modal-shell>

      <!-- Incident Modal -->
      <app-tos-modal-shell [open]="incidentModalOpen()" title="Log Operational Incident" subtitle="Recorded with timestamp & audit trace" (closed)="incidentModalOpen.set(false)">
        <form [formGroup]="incidentForm" (ngSubmit)="submitIncident()" class="space-y-3 text-sm">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="ops-inc-type" class="block text-xs font-semibold text-[#334155] mb-1">Type</label>
              <select id="ops-inc-type" formControlName="incidentType" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm">
                <option value="INJURY">Injury</option>
                <option value="EQUIPMENT">Equipment</option>
                <option value="CONDUCT">Conduct Warning</option>
                <option value="DELAY">Court Delay</option>
                <option value="PROTEST">Official Protest</option>
              </select>
            </div>
            <div>
              <label for="ops-inc-sev" class="block text-xs font-semibold text-[#334155] mb-1">Severity</label>
              <select id="ops-inc-sev" formControlName="severity" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm">
                <option value="INFO">Info</option>
                <option value="WARNING">Warning</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>
          </div>
          <div>
            <label for="ops-inc-desc" class="block text-xs font-semibold text-[#334155] mb-1">Description</label>
            <textarea id="ops-inc-desc" rows="3" formControlName="description" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"></textarea>
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="tos-btn-secondary text-xs px-3 py-2 cursor-pointer" (click)="incidentModalOpen.set(false)">Cancel</button>
            <button type="submit" [disabled]="incidentForm.invalid" class="tos-btn-primary text-xs px-4 py-2 cursor-pointer">Save Incident</button>
          </div>
        </form>
      </app-tos-modal-shell>
    </app-admin-layout>
  `,
})
export class MatchCommandCenterPage implements OnInit, OnDestroy {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(MatchOpsApiService);
  private readonly checkInApi = inject(CheckInApiService);
  private readonly stomp = inject(StompRealtimeService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(TosToastService);

  protected readonly board = signal<CommandCenterDto | null>(null);
  protected readonly wsState = signal<WsConnectionState>('DISCONNECTED');
  protected readonly activeMatch = signal<OpsMatchDto | null>(null);
  protected readonly callModalOpen = signal(false);
  protected readonly outcomeModalOpen = signal(false);
  protected readonly incidentModalOpen = signal(false);
  protected readonly nowMs = signal(Date.now());
  protected stateFilter = '';
  private unsubWs?: () => void;
  private tickTimer?: ReturnType<typeof setInterval>;

  protected readonly filteredMatches = computed(() => {
    const matches = this.board()?.matches ?? [];
    return this.stateFilter ? matches.filter((m) => m.opsState === this.stateFilter) : matches;
  });

  protected readonly callForm = this.fb.nonNullable.group({
    courtId: ['', Validators.required],
    umpireName: [''],
  });

  protected readonly outcomeForm = this.fb.nonNullable.group({
    outcomeType: ['WALKOVER', Validators.required],
    winnerSlot: [1],
    reason: ['', Validators.required],
  });

  protected readonly incidentForm = this.fb.nonNullable.group({
    incidentType: ['INJURY', Validators.required],
    severity: ['WARNING', Validators.required],
    description: ['', Validators.required],
  });

  ngOnInit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.route.snapshot.paramMap.get('id');
    if (!orgId || !tid) return;
    this.api.getCommandCenter(orgId, tid).subscribe((b) => this.board.set(b));
    if (typeof window !== 'undefined') {
      this.tickTimer = setInterval(() => this.nowMs.set(Date.now()), 1000);
    }
    this.unsubWs = this.stomp.subscribe<CommandCenterDto>(
      `/topic/org/${orgId}/tournaments/${tid}/operations`,
      (updated) => this.board.set(updated),
      (st) => this.wsState.set(st),
    );
  }

  ngOnDestroy(): void {
    this.unsubWs?.();
    if (this.tickTimer) clearInterval(this.tickTimer);
  }

  protected restLabel(iso: string | null): string | null {
    if (!iso) return null;
    const ms = new Date(iso).getTime() - this.nowMs();
    if (Number.isNaN(ms) || ms <= 0) return null;
    const totalSec = Math.ceil(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }

  protected whatsappCallUrl(m: OpsMatchDto): string {
    const rawPhone = (m.player1Phone || m.player2Phone || '').replace(/[^0-9]/g, '');
    const msg = `Match Call: ${m.matchCode} (${m.categoryName} - ${m.roundName}) — ${m.player1Name} vs ${m.player2Name}. Please report to ${m.courtName || 'assigned court'} immediately.`;
    return rawPhone ? `https://wa.me/${rawPhone}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }

  protected toggleCheckIn(m: OpsMatchDto): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.board()?.tournamentId;
    if (!orgId || !tid) return;
    const next = !(m.player1CheckedIn && m.player2CheckedIn);
    this.api.checkIn(orgId, tid, m.matchId, next, next).subscribe({
      next: (b) => {
        this.board.set(b);
        this.toast.show({ title: `${m.matchCode} player check-in updated.`, tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Check-in failed.', tone: 'error' }),
    });
  }

  protected createMatchCheckInQr(m: OpsMatchDto): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.board()?.tournamentId;
    if (!orgId || !tid) return;
    this.checkInApi
      .createSession(orgId, tid, {
        scopeType: 'MATCH',
        matchId: m.matchId,
        title: `Match ${m.matchCode} Check-In`,
        verificationMode: 'FLEXIBLE',
      })
      .subscribe({
        next: (s) => {
          const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:4201';
          const url = `${origin}${s.sharePath}`;
          if (typeof navigator !== 'undefined' && navigator.clipboard) {
            void navigator.clipboard.writeText(url);
          }
          this.toast.show({ title: `Match ${m.matchCode} Check-In QR link created & copied!`, tone: 'success' });
        },
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Could not create Match QR.', tone: 'error' }),
      });
  }

  protected openCallModal(m: OpsMatchDto): void {
    this.activeMatch.set(m);
    const freeCourt = this.board()?.courts.find((c) => !c.occupyingMatchId) ?? this.board()?.courts[0];
    this.callForm.reset({ courtId: m.courtId ?? freeCourt?.courtId ?? '', umpireName: m.umpireName ?? '' });
    this.callModalOpen.set(true);
  }

  protected submitCall(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.board()?.tournamentId;
    const m = this.activeMatch();
    if (!orgId || !tid || !m || this.callForm.invalid) return;
    const raw = this.callForm.getRawValue();
    this.api.callToCourt(orgId, tid, m.matchId, raw.courtId, raw.umpireName || undefined).subscribe({
      next: (b) => {
        this.board.set(b);
        this.callModalOpen.set(false);
        this.toast.show({ title: `${m.matchCode} called to court.`, tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Call to court rejected.', tone: 'error' }),
    });
  }

  protected startWarmup(m: OpsMatchDto): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.board()?.tournamentId;
    if (!orgId || !tid) return;
    this.api.startWarmup(orgId, tid, m.matchId).subscribe({
      next: (b) => {
        this.board.set(b);
        this.toast.show({ title: `${m.matchCode} warmup started.`, tone: 'info' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Failed to start warmup.', tone: 'error' }),
    });
  }

  protected openOutcomeModal(m: OpsMatchDto): void {
    this.activeMatch.set(m);
    this.outcomeForm.reset({ outcomeType: 'WALKOVER', winnerSlot: 1, reason: '' });
    this.outcomeModalOpen.set(true);
  }

  protected submitOutcome(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.board()?.tournamentId;
    const m = this.activeMatch();
    if (!orgId || !tid || !m || this.outcomeForm.invalid) return;
    const raw = this.outcomeForm.getRawValue();
    this.api.recordOutcome(orgId, tid, m.matchId, raw).subscribe({
      next: (b) => {
        this.board.set(b);
        this.outcomeModalOpen.set(false);
        this.toast.show({ title: `${m.matchCode} recorded as ${raw.outcomeType}.`, tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Outcome update failed.', tone: 'error' }),
    });
  }

  protected openIncidentModal(m: OpsMatchDto): void {
    this.activeMatch.set(m);
    this.incidentForm.reset({ incidentType: 'INJURY', severity: 'WARNING', description: '' });
    this.incidentModalOpen.set(true);
  }

  protected submitIncident(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.board()?.tournamentId;
    const m = this.activeMatch();
    if (!orgId || !tid || !m || this.incidentForm.invalid) return;
    this.api.addIncident(orgId, tid, m.matchId, this.incidentForm.getRawValue()).subscribe({
      next: (b) => {
        this.board.set(b);
        this.incidentModalOpen.set(false);
        this.toast.show({ title: 'Incident recorded.', tone: 'warning' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Failed to record incident.', tone: 'error' }),
    });
  }
}
