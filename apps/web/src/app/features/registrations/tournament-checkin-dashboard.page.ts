import { DOCUMENT, DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ViewportService } from '../../core/layout/viewport.service';
import { MatchOpsApiService, OpsMatchDto } from '../../core/operations/match-ops.service';
import {
  CheckInApiService,
  CheckInDashboardDto,
  CheckInSessionDto,
} from '../../core/players/check-in.service';
import { CategoryDto, TournamentApiService, TournamentDetailDto } from '../../core/tournaments/tournament.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosKpiCardComponent } from '../../shared/ui/tos-kpi-card.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-tournament-checkin-dashboard-page',
  standalone: true,
  imports: [
    DatePipe,
    FormsModule,
    RouterLink,
    AdminLayoutComponent,
    TosKpiCardComponent,
    TosStatusBadgeComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="QR Check-In & Attendance"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      @if (tournament(); as t) {
        <div class="max-w-7xl mx-auto space-y-5">
          <div class="relative overflow-hidden rounded-2xl bg-[#06182F] text-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 print:hidden shadow-md">
            <img
              src="/images/qr-checkin-banner.webp"
              width="1200"
              height="480"
              alt=""
              aria-hidden="true"
              class="pointer-events-none absolute inset-y-0 right-0 h-full w-full sm:w-2/3 object-cover object-right opacity-80"
            />
            <div
              aria-hidden="true"
              class="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06182F] via-[#06182F]/92 to-transparent"
            ></div>
            <div class="relative z-10">
              <p class="text-xs text-[#22E3D1] font-semibold">{{ t.name }} · Match-Day Desk</p>
              <h1 class="text-2xl font-bold">QR Check-In &amp; Live Attendance Dashboard</h1>
              <p class="text-xs text-slate-200">Generate tournament, category, or match QR codes. Players self-verify and mark attendance automatically.</p>
            </div>
            <div class="relative z-10 flex flex-wrap gap-2">
              <button type="button" class="rounded-lg bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-semibold cursor-pointer" (click)="refreshAll()">
                ↻ Refresh Live Stats
              </button>
              <a [routerLink]="['/app/tournaments', t.id, 'registrations']" class="rounded-lg bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-semibold">
                Registrations →
              </a>
              <a [routerLink]="['/app/tournaments', t.id, 'overview']" class="rounded-lg bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-semibold">
                ← Overview
              </a>
            </div>
          </div>

          @if (dashboard(); as dash) {
            @if (dash.checkInEnabled === false) {
              <div class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950 print:hidden">
                <span>
                  <strong>QR Check-In is currently disabled</strong> for this tournament. Draws, scheduling, and match operations proceed without requiring player check-in. Historical attendance logs remain preserved below.
                </span>
                <a [routerLink]="['/app/tournaments', t.id, 'overview']" class="rounded-lg bg-amber-600 hover:bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white">
                  Enable on Overview →
                </a>
              </div>
            }
            <section class="grid grid-cols-2 sm:grid-cols-4 gap-3 print:hidden">
              <app-tos-kpi-card label="Total Registered" [value]="dash.totalRegistered" tone="blue"><span kpiIcon>👥</span></app-tos-kpi-card>
              <app-tos-kpi-card label="Checked In" [value]="dash.totalCheckedIn" tone="green"><span kpiIcon>✓</span></app-tos-kpi-card>
              <app-tos-kpi-card label="Not Yet Checked In" [value]="dash.notCheckedIn" tone="amber"><span kpiIcon>⏳</span></app-tos-kpi-card>
              <app-tos-kpi-card label="Attendance Rate" [value]="dash.checkInPercentage + '%'" tone="cyan"><span kpiIcon>📊</span></app-tos-kpi-card>
            </section>
          }

          <div class="grid gap-5 lg:grid-cols-12 items-start">
            <!-- Left: QR Code Generator & Active Sessions (5 cols) -->
            <section class="min-w-0 lg:col-span-5 tos-card p-5 space-y-4">
              <div>
                <h2 class="text-base font-bold text-[#0F172A]">Check-In QR Codes</h2>
                <p class="text-xs text-[#64748B]">Print or display QR posters so players check in from their smartphones.</p>
              </div>

              <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3 text-xs print:hidden">
                <p class="font-bold text-[#0F172A]">Create New QR Check-In Session</p>
                <div class="grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <label for="chk-scope" class="block font-semibold text-[#334155] mb-1">QR Scope</label>
                    <select id="chk-scope" [(ngModel)]="newSession.scopeType" class="tos-input">
                      <option value="TOURNAMENT">Whole Tournament</option>
                      <option value="CATEGORY">Single Category</option>
                      <option value="MATCH">Specific Scheduled Match</option>
                    </select>
                  </div>
                  <div>
                    <label for="chk-vmode" class="block font-semibold text-[#334155] mb-1">Player Verification</label>
                    <select id="chk-vmode" [(ngModel)]="newSession.verificationMode" class="tos-input">
                      <option value="FLEXIBLE">Code+Contact or Mobile OTP</option>
                      <option value="MOBILE_OTP">Strict Mobile OTP Only</option>
                      <option value="REG_CODE_AND_CONTACT">Registration Code + Contact</option>
                    </select>
                  </div>
                  @if (newSession.scopeType === 'CATEGORY') {
                    <div class="sm:col-span-2">
                      <label for="chk-cat" class="block font-semibold text-[#334155] mb-1">Target Category *</label>
                      <select id="chk-cat" [(ngModel)]="newSession.categoryId" class="tos-input">
                        @for (c of categories(); track c.id) {
                          <option [value]="c.id">{{ c.name }} ({{ c.discipline }})</option>
                        }
                      </select>
                    </div>
                  }
                  @if (newSession.scopeType === 'MATCH') {
                    <div class="sm:col-span-2">
                      <label for="chk-match" class="block font-semibold text-[#334155] mb-1">Target Match *</label>
                      <select id="chk-match" [(ngModel)]="newSession.matchId" class="tos-input">
                        @for (m of activeMatches(); track m.matchId) {
                          <option [value]="m.matchId">{{ m.matchCode }} · {{ m.player1Name }} vs {{ m.player2Name }}</option>
                        }
                      </select>
                    </div>
                  }
                  <div class="sm:col-span-2">
                    <label for="chk-title" class="block font-semibold text-[#334155] mb-1">Poster Title</label>
                    <input id="chk-title" type="text" [(ngModel)]="newSession.title" class="tos-input" placeholder="Main Entrance Check-In Desk" />
                  </div>
                  <div>
                    <label for="chk-start" class="block font-semibold text-[#334155] mb-1">Check-In Opens (Optional)</label>
                    <input id="chk-start" type="datetime-local" [(ngModel)]="newSession.startsAtLocal" class="tos-input" />
                  </div>
                  <div>
                    <label for="chk-close" class="block font-semibold text-[#334155] mb-1">Check-In Closes (Optional)</label>
                    <input id="chk-close" type="datetime-local" [(ngModel)]="newSession.closesAtLocal" class="tos-input" />
                  </div>
                </div>
                <button type="button" class="tos-btn-primary w-full justify-center cursor-pointer" (click)="createQrSession()">
                  + Generate Check-In QR Code
                </button>
              </div>

              @if (sessions().length === 0) {
                <p class="text-xs text-[#64748B]">No check-in QR sessions created yet. Click "+ Generate Check-In QR Code" above.</p>
              } @else {
                <div class="space-y-3">
                  @for (s of sessions(); track s.id) {
                    <div class="rounded-xl border border-[#CBD5E1] bg-white p-4 space-y-2.5 text-xs">
                      <div class="flex items-start justify-between gap-2">
                        <div>
                          <div class="flex items-center gap-2">
                            <app-tos-status-badge [label]="s.scopeType" tone="info" />
                            <app-tos-status-badge [label]="s.active ? 'ACTIVE' : 'PAUSED'" [tone]="s.active ? 'success' : 'neutral'" />
                          </div>
                          <p class="font-bold text-sm text-[#0F172A] mt-1">{{ s.title }}</p>
                          @if (s.categoryName) {
                            <p class="text-[#64748B]">Category: {{ s.categoryName }}</p>
                          }
                          @if (s.matchCode) {
                            <p class="text-[#64748B]">Match: {{ s.matchCode }}</p>
                          }
                        </div>
                        <span class="font-mono text-[11px] text-[#64748B]">{{ s.scanCount }} scans</span>
                      </div>

                      <div class="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center gap-3">
                        <img [src]="qrImageUrl(s.id)" [alt]="s.title + ' QR Code'" class="w-24 h-24 rounded border border-[#E2E8F0] bg-white" />
                        <div class="space-y-1.5 min-w-0 flex-1">
                          <p class="font-mono text-[11px] truncate text-[#0755FF]">{{ fullCheckInUrl(s) }}</p>
                          <div class="flex flex-wrap gap-1.5 print:hidden">
                            <button type="button" class="tos-btn-primary text-[11px] px-2.5 py-1 cursor-pointer" (click)="copyCheckInUrl(s)">Copy</button>
                            <a [href]="fullCheckInUrl(s)" target="_blank" rel="noopener" class="tos-btn-secondary text-[11px] px-2.5 py-1">Open ↗</a>
                            <a [href]="qrImageUrl(s.id)" download="tournament-checkin-qr.png" class="tos-btn-secondary text-[11px] px-2.5 py-1">Download PNG</a>
                            <button type="button" class="tos-btn-secondary text-[11px] px-2.5 py-1 cursor-pointer" (click)="printPoster()">Print</button>
                          </div>
                        </div>
                      </div>

                      <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#F1F5F9] print:hidden">
                        <label class="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                          <input type="checkbox" [checked]="s.active" (change)="toggleSessionActive(s)" />
                          Active
                        </label>
                        <div class="flex gap-3">
                          <button type="button" class="font-semibold text-[#B45309] hover:underline cursor-pointer" (click)="regenerateToken(s.id)">Regenerate</button>
                          <button type="button" class="font-semibold text-[#DC2626] hover:underline cursor-pointer" (click)="revokeSession(s.id)">Revoke</button>
                        </div>
                      </div>
                    </div>
                  }
                </div>
              }
            </section>

            <!-- Right: Category Stats & Live Attendance Roster (7 cols) -->
            <section class="min-w-0 lg:col-span-7 space-y-4 print:hidden">
              @if (dashboard(); as dash) {
                <div class="tos-card p-5 space-y-3">
                  <h2 class="text-sm font-bold text-[#0F172A]">Category-Wise Attendance</h2>
                  <div class="grid gap-2.5 sm:grid-cols-2">
                    @for (cs of dash.categoryStats; track cs.categoryId) {
                      <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-1.5 text-xs">
                        <div class="flex items-center justify-between font-bold text-[#0F172A]">
                          <span>{{ cs.categoryName }}</span>
                          <span>{{ cs.checkedInCount }}/{{ cs.totalRegistered }} ({{ cs.percentage }}%)</span>
                        </div>
                        <div class="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                          <div class="h-full bg-emerald-500 transition-all" [style.width.%]="cs.percentage"></div>
                        </div>
                      </div>
                    }
                  </div>
                </div>
              }

              <div class="tos-card p-5 space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-3">
                  <div class="flex flex-wrap items-center gap-2 flex-1">
                    <input
                      type="text"
                      [(ngModel)]="searchQuery"
                      (ngModelChange)="loadDashboard()"
                      placeholder="Search player or REG code…"
                      aria-label="Search attendance roster"
                      class="tos-input w-48"
                    />
                    <select [(ngModel)]="filterCategoryId" (ngModelChange)="loadDashboard()" class="tos-input w-40" aria-label="Filter category">
                      <option value="">All Categories</option>
                      @for (c of categories(); track c.id) {
                        <option [value]="c.id">{{ c.name }}</option>
                      }
                    </select>
                    <select [(ngModel)]="filterStatus" (ngModelChange)="loadDashboard()" class="tos-input w-36" aria-label="Filter attendance status">
                      <option value="ALL">All Statuses</option>
                      <option value="CHECKED_IN">Checked In</option>
                      <option value="NOT_CHECKED_IN">Not Checked In</option>
                    </select>
                  </div>
                  <div class="flex gap-2">
                    <a [href]="exportUrl('csv')" class="tos-btn-secondary text-xs px-3 py-1.5">Export CSV</a>
                    <a [href]="exportUrl('xlsx')" class="tos-btn-primary text-xs px-3 py-1.5">Export Excel</a>
                  </div>
                </div>

                @if (viewport.isBelowMd()) {
                  <!-- Mobile Check-In Cards (< md) -->
                  <div class="divide-y divide-[#E2E8F0]">
                  @for (row of dashboard()?.entries ?? []; track row.registrationId) {
                    <div class="py-3.5 space-y-2.5 text-xs">
                      <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                          <p class="font-bold text-sm text-[#0F172A] truncate">{{ row.participantName }}</p>
                          <p class="font-mono font-bold text-[#0755FF]">{{ row.registrationCode }} · {{ row.categoryName }}</p>
                        </div>
                        @if (row.checkedIn) {
                          <app-tos-status-badge label="CHECKED IN" tone="success" />
                        } @else {
                          <app-tos-status-badge label="NOT CHECKED IN" tone="warning" />
                        }
                      </div>
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-[11px] text-[#64748B]">
                          @if (row.checkedIn) {
                            {{ row.checkInMethod }} · {{ row.checkedInAt | date:'shortTime' }}
                          } @else {
                            {{ row.status }}
                          }
                        </span>
                        @if (!row.checkedIn && row.status === 'APPROVED') {
                          <button type="button" class="tos-btn-primary !min-h-[44px] px-3 text-xs cursor-pointer" (click)="manualCheckIn(row.registrationId)">
                            Manual Check-In
                          </button>
                        } @else if (row.checkedIn) {
                          <button type="button" class="rounded-lg border border-red-200 bg-red-50 min-h-[44px] px-3 text-xs font-semibold text-[#B91C1C] cursor-pointer" (click)="undoCheckIn(row.registrationId)">
                            Undo (Audit)
                          </button>
                        }
                      </div>
                    </div>
                  }
                  </div>
                } @else {
                  <!-- Tablet & Desktop Check-In Table (>= md) -->
                  <div class="overflow-x-auto">
                    <table class="w-full text-xs text-left">
                    <thead class="uppercase text-[#64748B] border-b border-[#E2E8F0]">
                      <tr>
                        <th class="py-2 pr-3">Code</th>
                        <th class="py-2 px-2">Player / Team</th>
                        <th class="py-2 px-2">Category</th>
                        <th class="py-2 px-2">Attendance</th>
                        <th class="py-2 pl-2 text-right">Admin Action</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-[#F1F5F9]">
                      @for (row of dashboard()?.entries ?? []; track row.registrationId) {
                        <tr>
                          <td class="py-2.5 pr-3 font-mono font-bold text-[#0755FF]">{{ row.registrationCode }}</td>
                          <td class="py-2.5 px-2 font-semibold text-[#0F172A]">
                            {{ row.participantName }}
                            @if (row.matchCheckInsCount > 0) {
                              <span class="block text-[10px] text-emerald-700">{{ row.matchCheckInsCount }} match check-in(s)</span>
                            }
                          </td>
                          <td class="py-2.5 px-2">{{ row.categoryName }}</td>
                          <td class="py-2.5 px-2">
                            @if (row.checkedIn) {
                              <app-tos-status-badge label="CHECKED IN" tone="success" />
                              <span class="block text-[10px] text-[#64748B] mt-0.5">
                                {{ row.checkInMethod }} · {{ row.checkedInAt | date:'shortTime' }}
                              </span>
                            } @else {
                              <app-tos-status-badge label="NOT CHECKED IN" tone="warning" />
                            }
                          </td>
                          <td class="py-2.5 pl-2 text-right">
                            @if (!row.checkedIn && row.status === 'APPROVED') {
                              <button type="button" class="tos-btn-primary text-[11px] px-2.5 py-1 cursor-pointer" (click)="manualCheckIn(row.registrationId)">
                                Manual Check-In
                              </button>
                            } @else if (row.checkedIn) {
                              <button type="button" class="rounded border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C] cursor-pointer" (click)="undoCheckIn(row.registrationId)">
                                Undo (Audit)
                              </button>
                            } @else {
                              <span class="text-[11px] text-[#94A3B8]">{{ row.status }}</span>
                            }
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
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
export class TournamentCheckInDashboardPage implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly viewport = inject(ViewportService);
  private readonly tourneyApi = inject(TournamentApiService);
  private readonly checkInApi = inject(CheckInApiService);
  private readonly opsApi = inject(MatchOpsApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly doc = inject(DOCUMENT);
  private readonly toast = inject(TosToastService);

  protected readonly tournament = signal<TournamentDetailDto | null>(null);
  protected readonly categories = computed<CategoryDto[]>(() => this.tournament()?.categories ?? []);
  protected readonly dashboard = signal<CheckInDashboardDto | null>(null);
  protected readonly sessions = signal<CheckInSessionDto[]>([]);
  protected readonly activeMatches = signal<OpsMatchDto[]>([]);

  protected searchQuery = '';
  protected filterCategoryId = '';
  protected filterStatus = 'ALL';

  protected newSession = {
    scopeType: 'TOURNAMENT',
    categoryId: '',
    matchId: '',
    title: '',
    verificationMode: 'FLEXIBLE',
    startsAtLocal: '',
    closesAtLocal: '',
  };

  ngOnInit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.route.snapshot.paramMap.get('id');
    if (!orgId || !tid) return;
    this.tourneyApi.getTournament(orgId, tid).subscribe((t) => {
      this.tournament.set(t);
      if (t.categories.length > 0 && !this.newSession.categoryId) {
        this.newSession.categoryId = t.categories[0].id;
      }
    });
    this.opsApi.getCommandCenter(orgId, tid).subscribe({
      next: (b) => {
        const list = b.matches.filter((m) => m.opsState !== 'COMPLETED');
        this.activeMatches.set(list);
        if (list.length > 0 && !this.newSession.matchId) {
          this.newSession.matchId = list[0].matchId;
        }
      },
      error: () => {},
    });
    this.refreshAll();
  }

  protected refreshAll(): void {
    this.loadDashboard();
    this.loadSessions();
  }

  protected loadDashboard(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.route.snapshot.paramMap.get('id');
    if (!orgId || !tid) return;
    this.checkInApi
      .getDashboard(orgId, tid, this.filterCategoryId, this.filterStatus, this.searchQuery)
      .subscribe((d) => this.dashboard.set(d));
  }

  protected loadSessions(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.route.snapshot.paramMap.get('id');
    if (!orgId || !tid) return;
    this.checkInApi.listSessions(orgId, tid).subscribe((list) => this.sessions.set(list));
  }

  protected createQrSession(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid) return;
    this.checkInApi
      .createSession(orgId, tid, {
        scopeType: this.newSession.scopeType,
        categoryId: this.newSession.scopeType === 'CATEGORY' ? this.newSession.categoryId || null : null,
        matchId: this.newSession.scopeType === 'MATCH' ? this.newSession.matchId || null : null,
        title: this.newSession.title.trim() || undefined,
        verificationMode: this.newSession.verificationMode,
        startsAt: this.newSession.startsAtLocal ? new Date(this.newSession.startsAtLocal).toISOString() : null,
        closesAt: this.newSession.closesAtLocal ? new Date(this.newSession.closesAtLocal).toISOString() : null,
      })
      .subscribe({
        next: (created) => {
          this.sessions.update((prev) => [created, ...prev]);
          this.newSession.title = '';
          this.toast.show({ title: 'Check-In QR session generated.', tone: 'success' });
        },
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Could not create QR session.', tone: 'error' }),
      });
  }

  protected toggleSessionActive(s: CheckInSessionDto): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid) return;
    this.checkInApi.updateSession(orgId, tid, s.id, { active: !s.active }).subscribe({
      next: (u) => {
        this.sessions.update((list) => list.map((x) => (x.id === u.id ? u : x)));
        this.toast.show({ title: u.active ? 'QR check-in activated.' : 'QR check-in paused.', tone: 'info' });
      },
    });
  }

  protected regenerateToken(sessionId: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid) return;
    this.checkInApi.regenerateSession(orgId, tid, sessionId).subscribe((u) => {
      this.sessions.update((list) => list.map((x) => (x.id === u.id ? u : x)));
      this.toast.show({ title: 'Check-In QR token regenerated. Old QR invalidated.', tone: 'success' });
    });
  }

  protected revokeSession(sessionId: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid) return;
    this.checkInApi.revokeSession(orgId, tid, sessionId).subscribe(() => {
      this.sessions.update((list) => list.filter((x) => x.id !== sessionId));
      this.toast.show({ title: 'Check-In QR session revoked.', tone: 'warning' });
    });
  }

  protected manualCheckIn(registrationId: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid) return;
    this.checkInApi
      .correctAttendance(orgId, tid, registrationId, { action: 'CHECK_IN', reason: 'Manual desk check-in' })
      .subscribe({
        next: (dash) => {
          this.dashboard.set(dash);
          this.toast.show({ title: 'Player checked in manually.', tone: 'success' });
        },
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Check-in failed.', tone: 'error' }),
      });
  }

  protected undoCheckIn(registrationId: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid) return;
    const reason = typeof window !== 'undefined'
      ? window.prompt('Enter audit reason for correcting/undoing attendance:', 'Player did not arrive at court')
      : 'Manual correction';
    if (!reason || !reason.trim()) return;
    this.checkInApi
      .correctAttendance(orgId, tid, registrationId, { action: 'UNDO_CHECK_IN', reason: reason.trim() })
      .subscribe({
        next: (dash) => {
          this.dashboard.set(dash);
          this.toast.show({ title: 'Attendance corrected and audited.', tone: 'warning' });
        },
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Correction failed.', tone: 'error' }),
      });
  }

  protected fullCheckInUrl(s: CheckInSessionDto): string {
    const origin = this.doc?.location?.origin ?? 'http://localhost:4201';
    return `${origin}${s.sharePath}`;
  }

  protected qrImageUrl(sessionId: string): string {
    const orgId = this.auth.activeOrganization()?.id ?? '';
    const tid = this.tournament()?.id ?? '';
    const origin = this.doc?.location?.origin ?? 'http://localhost:4201';
    return this.checkInApi.sessionQrUrl(orgId, tid, sessionId, origin);
  }

  protected copyCheckInUrl(s: CheckInSessionDto): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(this.fullCheckInUrl(s));
      this.toast.show({ title: 'Check-In URL copied!', tone: 'success' });
    }
  }

  protected exportUrl(fmt: 'csv' | 'xlsx'): string {
    const orgId = this.auth.activeOrganization()?.id ?? '';
    const tid = this.tournament()?.id ?? '';
    return this.checkInApi.exportAttendanceUrl(orgId, tid, fmt, this.filterCategoryId, this.filterStatus, this.searchQuery);
  }

  protected printPoster(): void {
    if (typeof window !== 'undefined') window.print();
  }
}
