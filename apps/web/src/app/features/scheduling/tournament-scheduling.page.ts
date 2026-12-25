import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ViewportService } from '../../core/layout/viewport.service';
import {
  ScheduleBoardDto,
  ScheduledMatchDto,
  SchedulingApiService,
} from '../../core/scheduling/scheduling.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosKpiCardComponent } from '../../shared/ui/tos-kpi-card.component';
import { TosModalShellComponent } from '../../shared/ui/tos-modal.component';
import { TosStatePanelComponent } from '../../shared/ui/tos-state-panel.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-tournament-scheduling-page',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    AdminLayoutComponent,
    TosKpiCardComponent,
    TosStatusBadgeComponent,
    TosStatePanelComponent,
    TosModalShellComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Match Scheduling"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      @if (board(); as b) {
        <div class="max-w-7xl mx-auto space-y-5">
          <!-- Tournament Sub-Nav Banner matching 001 / 028 / 019 -->
          <section class="rounded-2xl bg-gradient-to-r from-[#06182F] via-[#0B2D5B] to-[#0755FF] text-white p-5 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p class="text-xs text-[#00DCE5] font-semibold">
                  {{ b.tournamentName }} · {{ b.timezone }} · Schedule v{{ b.publishedVersion }}
                </p>
                <h1 class="text-2xl font-bold">Court &amp; Match Scheduling</h1>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  class="rounded-lg bg-white text-[#06182F] hover:bg-slate-100 px-3.5 py-2 text-xs font-bold cursor-pointer"
                  [disabled]="busy()"
                  (click)="runAutoSchedule()"
                >
                  {{ busy() ? 'Scheduling...' : '✨ Auto Schedule' }}
                </button>
                <button
                  type="button"
                  class="rounded-lg bg-[#10B981] hover:bg-[#059669] px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                  (click)="publishSchedule()"
                >
                  Publish Schedule
                </button>
                <a [routerLink]="['/app/tournaments', b.tournamentId, 'overview']" class="rounded-lg bg-white/15 hover:bg-white/25 px-3 py-2 text-xs font-semibold">
                  ← Overview
                </a>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-white/15 text-xs font-semibold">
              @for (tab of tabs; track tab.key) {
                <button
                  type="button"
                  class="rounded-lg px-3 py-1.5 cursor-pointer transition-colors"
                  [class]="activeTab() === tab.key ? 'bg-white text-[#06182F]' : 'bg-white/10 text-white hover:bg-white/20'"
                  (click)="activeTab.set(tab.key)"
                >
                  {{ tab.label }}{{ tab.key === 'conflicts' ? ' (' + b.conflicts.length + ')' : '' }}
                </button>
              }
            </div>
          </section>

          <!-- KPI Strip matching 001 / 019 -->
          <section class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <app-tos-kpi-card label="Total Matches" [value]="b.totalMatches" tone="blue"><span kpiIcon>🏸</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Scheduled" [value]="b.scheduledMatches" tone="green"><span kpiIcon>✓</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Unscheduled" [value]="b.unscheduledMatches" tone="amber"><span kpiIcon>⏳</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Venues" [value]="b.totalVenues" tone="purple"><span kpiIcon>🏟</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Courts" [value]="b.totalCourts" tone="cyan"><span kpiIcon>📐</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Conflicts" [value]="b.conflicts.length" tone="red"><span kpiIcon>⚠</span></app-tos-kpi-card>
          </section>

          @if (b.totalCourts === 0) {
            <app-tos-state-panel
              title="No courts configured for scheduling"
              description="Configure at least one venue and badminton court in Venues & Courts before placing matches."
              actionLabel="Open Venues & Courts"
              (action)="goToVenues()"
            />
          } @else {
            <!-- Filters Bar -->
            <div class="tos-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div class="flex flex-wrap items-center gap-2">
                <select [(ngModel)]="filterCategory" class="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 font-semibold">
                  <option value="">All Categories</option>
                  @for (code of categoryCodes(); track code) {
                    <option [value]="code">{{ code }}</option>
                  }
                </select>
                <select [(ngModel)]="filterCourtId" class="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 font-semibold">
                  <option value="">All Courts</option>
                  @for (c of b.courts; track c.id) {
                    <option [value]="c.id">{{ c.name }}</option>
                  }
                </select>
              </div>
              <div class="text-xs font-semibold text-[#64748B]">
                Drag a match card onto a court lane or click Assign Slot to reschedule manually.
              </div>
            </div>

            <!-- SCHEDULE / COURT TIMELINE / DAY CALENDAR VIEW -->
            @if (activeTab() === 'schedule' || activeTab() === 'court' || activeTab() === 'day') {
              <div class="grid gap-4 lg:grid-cols-12 items-start">
                <!-- Court Allocation Board matching 028 / 001 -->
                <section class="min-w-0 lg:col-span-8 tos-card p-5 space-y-4">
                  <div class="flex items-center justify-between">
                    <h2 class="text-base font-bold text-[#0F172A]">
                      {{ activeTab() === 'day' ? 'Day Schedule Grid' : 'Court Timeline Matrix' }}
                    </h2>
                    <span class="text-xs text-[#64748B]">{{ filteredMatches().length }} matches</span>
                  </div>

                  <div class="grid gap-3 md:grid-cols-2">
                    @for (court of visibleCourts(); track court.id) {
                      <div
                        class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5"
                        (dragover)="$event.preventDefault()"
                        (drop)="onDropToCourt($event, court.id)"
                      >
                        <div class="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                          <div>
                            <p class="text-sm font-bold text-[#0F172A]">{{ court.name }}</p>
                            <p class="text-[11px] text-[#64748B]">{{ court.hallName || 'Main Arena' }}</p>
                          </div>
                          <app-tos-status-badge [label]="court.status" [tone]="court.status === 'AVAILABLE' ? 'success' : 'warning'" />
                        </div>

                        @for (m of matchesOnCourt(court.id); track m.matchId) {
                          <div
                            draggable="true"
                            (dragstart)="onDragStart($event, m.matchId)"
                            class="rounded-lg border border-blue-200 bg-white p-2.5 shadow-xs space-y-1 cursor-grab"
                          >
                            <div class="flex items-center justify-between gap-2 text-xs">
                              <span class="font-bold text-[#0755FF]">{{ m.matchCode }} · {{ m.categoryCode }} ({{ m.roundName }})</span>
                              <app-tos-status-badge [label]="m.scheduleStatus" [tone]="m.scheduleStatus === 'PUBLISHED' ? 'success' : 'info'" />
                            </div>
                            <p class="text-xs font-semibold text-[#0F172A]">{{ m.participantSummary }}</p>
                            <div class="flex items-center justify-between text-[11px] text-[#64748B] gap-2">
                              <span class="font-mono">{{ formatTimeRange(m.scheduledStart, m.scheduledEnd) }}</span>
                              <button type="button" class="inline-flex items-center min-h-[44px] md:min-h-0 px-2 text-[#0755FF] font-semibold hover:underline cursor-pointer" (click)="openAssignModal(m)">
                                Edit Slot
                              </button>
                            </div>
                          </div>
                        }
                        @if (matchesOnCourt(court.id).length === 0) {
                          <p class="text-xs text-[#64748B] py-3 text-center">Drop match here or click Auto Schedule</p>
                        }
                      </div>
                    }
                  </div>
                </section>

                <!-- Right: Unscheduled Queue & Scheduling Progress matching 028 / 001 -->
                <aside class="min-w-0 lg:col-span-4 space-y-4">
                  <div class="tos-card p-4 space-y-3">
                    <h2 class="text-sm font-bold text-[#0F172A]">Scheduling Progress</h2>
                    <div class="flex items-center justify-between text-xs font-semibold">
                      <span>{{ b.scheduledMatches }} / {{ b.totalMatches }} scheduled</span>
                      <span>{{ completionPct() }}%</span>
                    </div>
                    <div class="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div class="h-full bg-[#0755FF] transition-all" [style.width.%]="completionPct()"></div>
                    </div>
                  </div>

                  <div class="tos-card p-4 space-y-2.5">
                    <h2 class="text-sm font-bold text-[#0F172A]">Unscheduled Matches ({{ unscheduledMatches().length }})</h2>
                    @if (unscheduledMatches().length === 0) {
                      <p class="text-xs text-[#059669] font-semibold">All non-BYE matches are placed on courts.</p>
                    } @else {
                      <div class="space-y-2 max-h-96 overflow-y-auto">
                        @for (m of unscheduledMatches(); track m.matchId) {
                          <div
                            draggable="true"
                            (dragstart)="onDragStart($event, m.matchId)"
                            class="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 space-y-1 cursor-grab"
                          >
                            <div class="flex items-center justify-between text-xs">
                              <span class="font-bold text-[#0F172A]">{{ m.matchCode }} · {{ m.categoryCode }}</span>
                              <button type="button" class="text-[11px] font-semibold text-[#0755FF] hover:underline cursor-pointer" (click)="openAssignModal(m)">
                                Assign Slot
                              </button>
                            </div>
                            <p class="text-[11px] text-[#334155]">{{ m.participantSummary }}</p>
                          </div>
                        }
                      </div>
                    }
                  </div>
                </aside>
              </div>
            }

            <!-- MATCH LIST TAB -->
            @if (activeTab() === 'list') {
              <section class="tos-card p-4 sm:p-5">
                @if (viewport.isBelowMd()) {
                  <!-- Mobile Agenda Cards (< md) -->
                  <div class="divide-y divide-[#E2E8F0]">
                  @for (m of filteredMatches(); track m.matchId) {
                    <div class="py-3.5 space-y-2 text-xs">
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-bold text-[#0755FF]">{{ m.matchCode }} · {{ m.categoryCode }} ({{ m.roundName }})</span>
                        <app-tos-status-badge [label]="m.scheduleStatus" [tone]="m.scheduleStatus === 'PUBLISHED' ? 'success' : 'info'" />
                      </div>
                      <p class="font-semibold text-[#0F172A]">{{ m.participantSummary }}</p>
                      <div class="flex items-center justify-between gap-2 text-[#64748B]">
                        <span>{{ m.courtName || 'Unassigned' }} · {{ formatTimeRange(m.scheduledStart, m.scheduledEnd) }}</span>
                        <button type="button" class="tos-btn-secondary !min-h-[44px] px-3 text-xs text-[#0755FF]" (click)="openAssignModal(m)">
                          Edit Slot
                        </button>
                      </div>
                    </div>
                  }
                  </div>
                } @else {
                  <!-- Desktop Match Table (>= md) -->
                  <div class="overflow-x-auto">
                  <table class="w-full text-left text-xs">
                  <thead>
                    <tr class="border-b border-[#E2E8F0] text-[#64748B]">
                      <th class="py-2 pr-3">Match</th>
                      <th class="py-2 pr-3">Category / Round</th>
                      <th class="py-2 pr-3">Participants</th>
                      <th class="py-2 pr-3">Court &amp; Time</th>
                      <th class="py-2 pr-3">Status</th>
                      <th class="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-[#F1F5F9]">
                    @for (m of filteredMatches(); track m.matchId) {
                      <tr>
                        <td class="py-2.5 pr-3 font-bold">{{ m.matchCode }}</td>
                        <td class="py-2.5 pr-3">{{ m.categoryCode }} · {{ m.roundName }}</td>
                        <td class="py-2.5 pr-3">{{ m.participantSummary }}</td>
                        <td class="py-2.5 pr-3">
                          {{ m.courtName || 'Unassigned' }}
                          @if (m.scheduledStart) {
                            <span class="font-mono text-[11px] text-[#64748B] ml-1">{{ formatTimeRange(m.scheduledStart, m.scheduledEnd) }}</span>
                          }
                        </td>
                        <td class="py-2.5 pr-3">
                          <app-tos-status-badge [label]="m.scheduleStatus" [tone]="m.scheduleStatus === 'PUBLISHED' ? 'success' : m.scheduleStatus === 'DRAFT' ? 'info' : 'warning'" />
                        </td>
                        <td class="py-2.5 text-right">
                          <button type="button" class="text-[#0755FF] font-semibold hover:underline cursor-pointer" (click)="openAssignModal(m)">
                            Schedule / Edit
                          </button>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
                </div>
                }
              </section>
            }

            <!-- CONFLICTS TAB -->
            @if (activeTab() === 'conflicts') {
              <section class="tos-card p-5 space-y-3">
                <h2 class="text-base font-bold text-[#0F172A]">Conflict Inspector</h2>
                @if (b.conflicts.length === 0) {
                  <p class="text-sm font-semibold text-[#059669]">Zero hard court, player overlap, rest-buffer, or dependency conflicts detected.</p>
                } @else {
                  <div class="space-y-2">
                    @for (c of b.conflicts; track c.matchId + c.conflictType) {
                      <div class="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900 flex items-center justify-between">
                        <div>
                          <span class="font-bold">{{ c.conflictType }}:</span> {{ c.message }}
                        </div>
                        <app-tos-status-badge [label]="c.severity" tone="danger" />
                      </div>
                    }
                  </div>
                }
              </section>
            }

            <!-- SETTINGS TAB -->
            @if (activeTab() === 'settings') {
              <section class="tos-card p-5 max-w-xl space-y-4">
                <h2 class="text-base font-bold text-[#0F172A]">Auto-Scheduler Defaults</h2>
                <form [formGroup]="autoForm" (ngSubmit)="runAutoSchedule()" class="space-y-3 text-sm">
                  <div class="grid grid-cols-2 gap-3">
                    <div>
                      <label for="sched-auto-date" class="block text-xs font-semibold text-[#334155] mb-1">Start Date</label>
                      <input id="sched-auto-date" type="date" formControlName="startDate" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label for="sched-auto-dur" class="block text-xs font-semibold text-[#334155] mb-1">Match Duration (min)</label>
                      <input id="sched-auto-dur" type="number" min="15" formControlName="matchDurationMinutes" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
                    </div>
                  </div>
                  <div class="grid grid-cols-3 gap-3">
                    <div>
                      <label for="sched-day-start" class="block text-xs font-semibold text-[#334155] mb-1">Day Start</label>
                      <input id="sched-day-start" type="text" formControlName="dayStartTime" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label for="sched-day-end" class="block text-xs font-semibold text-[#334155] mb-1">Day End</label>
                      <input id="sched-day-end" type="text" formControlName="dayEndTime" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label for="sched-rest-buf" class="block text-xs font-semibold text-[#334155] mb-1">Rest Buffer (min)</label>
                      <input id="sched-rest-buf" type="number" min="0" formControlName="restBufferMinutes" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
                    </div>
                  </div>
                  <label class="flex items-center gap-2 text-xs font-semibold text-[#334155]">
                    <input type="checkbox" formControlName="rescheduleAll" /> Re-optimize already scheduled slots
                  </label>
                  <button type="submit" class="tos-btn-primary text-xs px-4 py-2 cursor-pointer">Apply &amp; Auto Schedule</button>
                </form>
              </section>
            }
          }
        </div>
      }

      <!-- Assign / Reschedule Slot Modal -->
      <app-tos-modal-shell [open]="assignModalOpen()" title="Assign Match Court & Slot" subtitle="Server-enforced overlap, rest-gap & dependency checks" (closed)="assignModalOpen.set(false)">
        <form [formGroup]="slotForm" (ngSubmit)="submitSlot()" class="space-y-3 text-sm">
          <div>
            <label for="sched-slot-court" class="block text-xs font-semibold text-[#334155] mb-1">Court</label>
            <select id="sched-slot-court" formControlName="courtId" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm">
              @for (c of board()?.courts ?? []; track c.id) {
                <option [value]="c.id">{{ c.name }} ({{ c.status }})</option>
              }
            </select>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="sched-slot-start" class="block text-xs font-semibold text-[#334155] mb-1">Start (ISO UTC)</label>
              <input id="sched-slot-start" type="text" formControlName="scheduledStart" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs font-mono" />
            </div>
            <div>
              <label for="sched-slot-end" class="block text-xs font-semibold text-[#334155] mb-1">End (ISO UTC)</label>
              <input id="sched-slot-end" type="text" formControlName="scheduledEnd" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs font-mono" />
            </div>
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="tos-btn-secondary text-xs px-3 py-2 cursor-pointer" (click)="assignModalOpen.set(false)">Cancel</button>
            <button type="submit" [disabled]="slotForm.invalid" class="tos-btn-primary text-xs px-4 py-2 cursor-pointer">Save Assignment</button>
          </div>
        </form>
      </app-tos-modal-shell>
    </app-admin-layout>
  `,
})
export class TournamentSchedulingPage implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly viewport = inject(ViewportService);
  private readonly api = inject(SchedulingApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(TosToastService);

  protected readonly board = signal<ScheduleBoardDto | null>(null);
  protected readonly activeTab = signal<'schedule' | 'court' | 'day' | 'list' | 'conflicts' | 'settings'>('schedule');
  protected readonly busy = signal(false);
  protected readonly assignModalOpen = signal(false);
  private editingMatchId: string | null = null;
  private draggedMatchId: string | null = null;

  protected filterCategory = '';
  protected filterCourtId = '';

  protected readonly tabs: { key: 'schedule' | 'court' | 'day' | 'list' | 'conflicts' | 'settings'; label: string }[] = [
    { key: 'schedule', label: 'Schedule View' },
    { key: 'court', label: 'Court Timeline' },
    { key: 'day', label: 'Day Calendar' },
    { key: 'list', label: 'Match List' },
    { key: 'conflicts', label: 'Conflicts' },
    { key: 'settings', label: 'Settings' },
  ];

  protected readonly categoryCodes = computed(() =>
    Array.from(new Set((this.board()?.matches ?? []).map((m) => m.categoryCode))),
  );

  protected readonly visibleCourts = computed(() => {
    const courts = this.board()?.courts ?? [];
    return this.filterCourtId ? courts.filter((c) => c.id === this.filterCourtId) : courts;
  });

  protected readonly filteredMatches = computed(() =>
    (this.board()?.matches ?? []).filter(
      (m) => (!this.filterCategory || m.categoryCode === this.filterCategory) && (!this.filterCourtId || !m.courtId || m.courtId === this.filterCourtId),
    ),
  );

  protected readonly unscheduledMatches = computed(() =>
    this.filteredMatches().filter((m) => m.scheduleStatus === 'UNSCHEDULED' || !m.courtId),
  );

  protected readonly completionPct = computed(() => {
    const b = this.board();
    if (!b || b.totalMatches === 0) return 0;
    return Math.round((b.scheduledMatches * 100) / b.totalMatches);
  });

  protected readonly autoForm = this.fb.nonNullable.group({
    startDate: ['2026-12-10'],
    dayStartTime: ['09:00'],
    dayEndTime: ['20:00'],
    matchDurationMinutes: [45],
    restBufferMinutes: [15],
    rescheduleAll: [false],
  });

  protected readonly slotForm = this.fb.nonNullable.group({
    courtId: ['', Validators.required],
    scheduledStart: ['2026-12-10T09:00:00Z', Validators.required],
    scheduledEnd: ['2026-12-10T09:45:00Z', Validators.required],
  });

  ngOnInit(): void {
    this.loadBoard();
  }

  protected loadBoard(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.route.snapshot.paramMap.get('id');
    if (!orgId || !tid) return;
    this.api.getScheduleBoard(orgId, tid).subscribe((b) => this.board.set(b));
  }

  protected matchesOnCourt(courtId: string): ScheduledMatchDto[] {
    return this.filteredMatches().filter((m) => m.courtId === courtId && m.scheduleStatus !== 'CANCELLED');
  }

  protected runAutoSchedule(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.board()?.tournamentId;
    if (!orgId || !tid) return;
    this.busy.set(true);
    this.api.autoSchedule(orgId, tid, this.autoForm.getRawValue()).subscribe({
      next: (b) => {
        this.board.set(b);
        this.busy.set(false);
        this.toast.show({ title: `Scheduled ${b.scheduledMatches} of ${b.totalMatches} matches.`, tone: 'success' });
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.show({ title: err?.error?.detail ?? 'Auto-scheduling failed.', tone: 'error' });
      },
    });
  }

  protected publishSchedule(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.board()?.tournamentId;
    if (!orgId || !tid) return;
    this.api.publishSchedule(orgId, tid).subscribe({
      next: (b) => {
        this.board.set(b);
        this.toast.show({ title: `Schedule v${b.publishedVersion} published.`, tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Failed to publish schedule.', tone: 'error' }),
    });
  }

  protected openAssignModal(m: ScheduledMatchDto): void {
    this.editingMatchId = m.matchId;
    const fallbackCourt = this.board()?.courts[0]?.id ?? '';
    this.slotForm.reset({
      courtId: m.courtId ?? fallbackCourt,
      scheduledStart: m.scheduledStart ?? '2026-12-10T09:00:00Z',
      scheduledEnd: m.scheduledEnd ?? '2026-12-10T09:45:00Z',
    });
    this.assignModalOpen.set(true);
  }

  protected submitSlot(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.board()?.tournamentId;
    if (!orgId || !tid || !this.editingMatchId || this.slotForm.invalid) return;
    const raw = this.slotForm.getRawValue();
    this.api.scheduleMatch(orgId, tid, this.editingMatchId, raw).subscribe({
      next: () => {
        this.assignModalOpen.set(false);
        this.toast.show({ title: 'Match slot updated.', tone: 'success' });
        this.loadBoard();
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Slot conflict detected.', tone: 'error' }),
    });
  }

  protected onDragStart(event: DragEvent, matchId: string): void {
    this.draggedMatchId = matchId;
    event.dataTransfer?.setData('text/plain', matchId);
  }

  protected onDropToCourt(event: DragEvent, courtId: string): void {
    event.preventDefault();
    const mid = this.draggedMatchId || event.dataTransfer?.getData('text/plain');
    this.draggedMatchId = null;
    if (!mid) return;
    const m = this.board()?.matches.find((item) => item.matchId === mid);
    if (!m) return;
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.board()?.tournamentId;
    if (!orgId || !tid) return;
    const start = m.scheduledStart ?? '2026-12-10T10:00:00Z';
    const end = m.scheduledEnd ?? '2026-12-10T10:45:00Z';
    this.api.scheduleMatch(orgId, tid, m.matchId, { courtId, scheduledStart: start, scheduledEnd: end }).subscribe({
      next: () => {
        this.toast.show({ title: `${m.matchCode} moved to court.`, tone: 'success' });
        this.loadBoard();
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Court drop conflict.', tone: 'error' }),
    });
  }

  protected formatTimeRange(start: string | null, end: string | null): string {
    if (!start || !end) return 'TBD';
    return `${start.slice(11, 16)}–${end.slice(11, 16)} UTC`;
  }

  protected goToVenues(): void {
    window.location.href = '/app/venues';
  }
}
