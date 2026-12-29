import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { TournamentApiService, TournamentDetailDto } from '../../core/tournaments/tournament.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { PublicShareLinksCardComponent } from '../../shared/ui/public-share-links-card.component';
import { TosKpiCardComponent } from '../../shared/ui/tos-kpi-card.component';
import { TosModalShellComponent } from '../../shared/ui/tos-modal.component';
import { StepItem, TosStepperComponent } from '../../shared/ui/tos-stepper.component';
import { StatusTone, TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-tournament-overview-page',
  standalone: true,
  imports: [
    RouterLink,
    AdminLayoutComponent,
    TosStatusBadgeComponent,
    TosStepperComponent,
    TosKpiCardComponent,
    PublicShareLinksCardComponent,
    TosModalShellComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Tournament Details"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      @if (detail(); as t) {
        <div class="max-w-7xl mx-auto space-y-5">
          <!-- Hero Tournament Banner (matching 041-tournament-overview.png) -->
          <section class="rounded-2xl bg-gradient-to-r from-[#06182F] via-[#0B2D5B] to-[#0755FF] text-white p-6 space-y-4">
            <div class="flex flex-wrap items-start justify-between gap-4">
              <div class="space-y-2">
                <div class="flex items-center gap-2.5">
                  <app-tos-status-badge [label]="t.status" [tone]="statusTone(t.status)" />
                  <span class="text-xs font-semibold text-[#00DCE5]">{{ t.level }} · {{ t.tournamentType }}</span>
                </div>
                <h1 class="text-2xl sm:text-3xl font-extrabold">{{ t.name }}</h1>
                <p class="text-xs sm:text-sm text-slate-200">
                  📅 {{ t.startDate || 'Dates TBA' }}{{ t.endDate ? ' – ' + t.endDate : '' }}
                  · 📍 {{ t.venueName || 'Venue TBA' }}{{ t.city ? ', ' + t.city : '' }}
                  · {{ t.categories.length }} Categories
                </p>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                @if (t.status === 'REGISTRATION_CLOSED' || t.status === 'CHECK_IN_OPEN') {
                  <button type="button" class="rounded-lg bg-amber-500 hover:bg-amber-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer" (click)="transitionTo('REGISTRATION_OPEN', 'Reopened player registration')">
                    ↺ Reopen Registration
                  </button>
                }
                @if (nextTransition(); as next) {
                  <button type="button" class="rounded-lg bg-[#10B981] hover:bg-[#059669] px-4 py-2 text-xs font-semibold text-white cursor-pointer" (click)="transitionTo(next)">
                    Transition → {{ next }}
                  </button>
                }
                <a [routerLink]="['/app/tournaments', t.id, 'wizard']" class="rounded-lg bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-semibold text-white">
                  Edit
                </a>
                <button type="button" class="rounded-lg bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer" (click)="duplicate()">
                  Duplicate
                </button>
                <button
                  type="button"
                  class="rounded-lg bg-red-500/80 hover:bg-red-600 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                  [disabled]="t.status === 'IN_PROGRESS'"
                  (click)="deleteConfirmOpen.set(true)"
                >
                  Delete
                </button>
              </div>
            </div>

            <!-- Horizontal Sub-Navigation Tabs -->
            <nav class="flex flex-wrap gap-2 pt-2 border-t border-white/15 text-xs font-semibold">
              <a [routerLink]="['/app/tournaments', t.id, 'overview']" class="rounded-lg bg-white text-[#06182F] px-3 py-1.5">Overview</a>
              <a [routerLink]="['/app/tournaments', t.id, 'registrations']" class="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-white">Registrations</a>
              @if (t.checkInEnabled !== false) {
                <a [routerLink]="['/app/tournaments', t.id, 'check-in']" class="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-white">QR Check-In</a>
              }
              <a [routerLink]="['/app/tournaments', t.id, 'form-builder']" class="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-white">Form Builder</a>
              <a [routerLink]="['/app/tournaments', t.id, 'categories']" class="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-white">Categories ({{ t.categories.length }})</a>
              <a [routerLink]="['/app/tournaments', t.id, 'draws']" class="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-white">Draws &amp; Fixtures</a>
              <a [routerLink]="['/app/tournaments', t.id, 'scheduling']" class="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-white">Scheduling</a>
              <a [routerLink]="['/app/tournaments', t.id, 'operations']" class="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-white">Operations</a>
              <a routerLink="/app/scoring" class="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-white">Live Scoring</a>
              <a [routerLink]="['/app/tournaments', t.id, 'results']" class="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-white">Results</a>
              <a [routerLink]="['/app/tournaments', t.id, 'certificates']" class="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-white">Certificates</a>
              <a [routerLink]="['/app/tournaments', t.id, 'analytics']" class="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-white">Analytics</a>
              <a [routerLink]="['/app/tournaments', t.id, 'staff']" class="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-white">Staff ({{ t.staff.length }})</a>
              <a [routerLink]="['/app/tournaments', t.id, 'rules']" class="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-white">Rules</a>
              <a [routerLink]="['/app/tournaments', t.id, 'wizard']" class="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-white">Edit Wizard</a>
            </nav>
          </section>

          <!-- Progress + Readiness Card -->
          <div class="grid gap-4 lg:grid-cols-12">
            <section class="min-w-0 lg:col-span-4 tos-card p-5 space-y-3">
              <h2 class="text-base font-bold text-[#0F172A]">Tournament Overview</h2>
              <dl class="divide-y divide-[#F1F5F9] text-xs">
                <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Sport</dt><dd class="font-semibold">Badminton</dd></div>
                <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Level</dt><dd class="font-semibold">{{ t.level }}</dd></div>
                <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Slug</dt><dd class="font-mono text-[#0755FF]">/{{ t.slug }}</dd></div>
                <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Timezone</dt><dd class="font-semibold">{{ t.timezone }}</dd></div>
                <div class="py-2 flex items-center justify-between gap-2">
                  <dt class="text-[#64748B]">QR Player Check-In</dt>
                  <dd class="flex items-center gap-2">
                    <app-tos-status-badge [label]="t.checkInEnabled !== false ? 'ENABLED' : 'OPTIONAL / OFF'" [tone]="t.checkInEnabled !== false ? 'success' : 'neutral'" />
                    <button type="button" class="text-[11px] font-bold text-[#0755FF] hover:underline cursor-pointer" (click)="toggleCheckInEnabled(t)">
                      {{ t.checkInEnabled !== false ? 'Disable' : 'Enable' }}
                    </button>
                  </dd>
                </div>
              </dl>
            </section>

            <section class="min-w-0 lg:col-span-8 tos-card p-5 space-y-3">
              <div class="flex items-center justify-between">
                <h2 class="text-base font-bold text-[#0F172A]">Tournament Lifecycle Progress</h2>
                <app-tos-status-badge [label]="t.readiness.publishReady ? 'Publish Ready' : 'Draft Checks Pending'" [tone]="t.readiness.publishReady ? 'success' : 'warning'" />
              </div>
              <app-tos-stepper [steps]="lifecycleSteps()" [currentIndex]="lifecycleIndex()" />
              @if (!t.readiness.publishReady) {
                <p class="text-xs text-[#B45309]">Missing to publish: {{ t.readiness.missingItems.join(', ') }}</p>
              }
            </section>
          </div>

          <!-- KPI Strip (real counts) -->
          <section class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <app-tos-kpi-card label="Categories" [value]="t.categories.length" tone="blue"><span kpiIcon>📚</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Max Capacity" [value]="totalCapacity()" tone="green"><span kpiIcon>👥</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Assigned Staff" [value]="t.staff.length" tone="purple"><span kpiIcon>🛡</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Total Registered" [value]="totalRegistered()" tone="cyan"><span kpiIcon>🏸</span></app-tos-kpi-card>
          </section>

          <app-public-share-links-card [orgId]="t.organizationId" [tournamentId]="t.id" [tournamentStatus]="t.status" mode="BOTH" />

          <!-- Category Summary + Staff + History -->
          <div class="grid gap-4 lg:grid-cols-12">
            <section class="min-w-0 lg:col-span-7 tos-card p-5 space-y-3">
              <div class="flex items-center justify-between">
                <h2 class="text-base font-bold text-[#0F172A]">Category Summary ({{ t.categories.length }})</h2>
                <a [routerLink]="['/app/tournaments', t.id, 'categories']" class="text-xs font-semibold text-[#0755FF] hover:underline">+ Manage Categories</a>
              </div>
              @if (t.categories.length === 0) {
                <p class="text-xs text-[#64748B]">No categories added yet.</p>
              } @else {
                <ul class="divide-y divide-[#F1F5F9] text-sm">
                  @for (c of t.categories; track c.id) {
                    <li class="py-2.5 flex items-center justify-between gap-3">
                      <div>
                        <p class="font-semibold text-[#0F172A]">{{ c.name }}</p>
                        <p class="text-xs text-[#64748B]">{{ c.discipline }} · {{ c.drawFormat }} · Max {{ c.maxEntries }}</p>
                      </div>
                      <app-tos-status-badge [label]="c.status" tone="success" />
                    </li>
                  }
                </ul>
              }
            </section>

            <section class="min-w-0 lg:col-span-5 tos-card p-5 space-y-4">
              <div class="flex items-center justify-between">
                <h2 class="text-base font-bold text-[#0F172A]">Tournament Team ({{ t.staff.length }})</h2>
                <a [routerLink]="['/app/tournaments', t.id, 'staff']" class="text-xs font-semibold text-[#0755FF] hover:underline">Manage Team →</a>
              </div>
              @if (t.staff.length === 0) {
                <p class="text-xs text-[#64748B]">No operational staff assigned yet.</p>
              } @else {
                <ul class="divide-y divide-[#F1F5F9] text-xs">
                  @for (s of t.staff; track s.id) {
                    <li class="py-2 flex items-center justify-between gap-2">
                      <span class="font-semibold text-[#0F172A]">{{ s.fullName }}</span>
                      <app-tos-status-badge [label]="s.staffRole" tone="info" />
                    </li>
                  }
                </ul>
              }

              <div class="pt-3 border-t border-[#E2E8F0] space-y-2">
                <h3 class="text-xs font-bold uppercase text-[#64748B]">Status History</h3>
                @for (h of t.statusHistory; track h.id) {
                  <p class="text-xs text-[#475569]">
                    {{ h.fromStatus ? h.fromStatus + ' → ' : '' }}<strong>{{ h.toStatus }}</strong> · {{ h.changedAt.slice(0, 16).replace('T', ' ') }}
                  </p>
                }
              </div>
            </section>
          </div>
        </div>

        <app-tos-modal-shell
          [open]="deleteConfirmOpen()"
          title="Delete Tournament?"
          subtitle="Empty drafts are permanently deleted; tournaments with existing registrations or matches are safely archived."
          (closed)="deleteConfirmOpen.set(false)"
        >
          <p class="text-sm text-[#334155]">
            Are you sure you want to delete <strong class="text-[#0F172A]">{{ t.name }}</strong>?
          </p>
          <ng-container modalActions>
            <button type="button" class="tos-btn-secondary" (click)="deleteConfirmOpen.set(false)">Cancel</button>
            <button
              type="button"
              class="rounded-xl bg-[#DC2626] hover:bg-red-700 px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              [disabled]="deleting()"
              (click)="confirmDelete()"
            >
              {{ deleting() ? 'Deleting...' : 'Confirm Delete' }}
            </button>
          </ng-container>
        </app-tos-modal-shell>
      }
    </app-admin-layout>
  `,
})
export class TournamentOverviewPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(TournamentApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(TosToastService);

  protected readonly detail = signal<TournamentDetailDto | null>(null);
  protected readonly deleteConfirmOpen = signal(false);
  protected readonly deleting = signal(false);

  protected readonly totalCapacity = computed(() =>
    (this.detail()?.categories ?? []).reduce((sum, c) => sum + c.maxEntries, 0),
  );
  protected readonly totalRegistered = computed(() =>
    (this.detail()?.categories ?? []).reduce((sum, c) => sum + c.registeredCount, 0),
  );

  private readonly lifecycleOrder = ['DRAFT', 'PUBLISHED', 'REGISTRATION_OPEN', 'REGISTRATION_CLOSED', 'IN_PROGRESS', 'COMPLETED'];

  protected readonly lifecycleIndex = computed(() => {
    const idx = this.lifecycleOrder.indexOf(this.detail()?.status ?? 'DRAFT');
    return idx >= 0 ? idx : 0;
  });

  protected readonly lifecycleSteps = computed<StepItem[]>(() =>
    this.lifecycleOrder.map((st, i) => ({
      id: st,
      label: st.replace('_', ' '),
      completed: i < this.lifecycleIndex(),
    })),
  );

  protected readonly nextTransition = computed(() => {
    switch (this.detail()?.status) {
      case 'DRAFT':
        return 'PUBLISHED';
      case 'PUBLISHED':
        return 'REGISTRATION_OPEN';
      case 'REGISTRATION_OPEN':
        return 'REGISTRATION_CLOSED';
      case 'REGISTRATION_CLOSED':
        return 'IN_PROGRESS';
      case 'IN_PROGRESS':
        return 'COMPLETED';
      default:
        return null;
    }
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.route.snapshot.paramMap.get('id');
    if (orgId && id) {
      this.api.getTournament(orgId, id).subscribe((d) => this.detail.set(d));
    }
  }

  protected transitionTo(targetStatus: string, reason?: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.detail()?.id;
    if (!orgId || !id) return;
    this.api.transitionTournament(orgId, id, targetStatus, reason).subscribe({
      next: (d) => {
        this.detail.set(d);
        this.toast.show({ title: `Tournament transitioned to ${targetStatus}.`, tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Transition blocked.', tone: 'error' }),
    });
  }

  protected toggleCheckInEnabled(t: TournamentDetailDto): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    const nextVal = t.checkInEnabled === false;
    this.api.updateTournament(orgId, t.id, { checkInEnabled: nextVal }).subscribe({
      next: (updated) => {
        this.detail.set(updated);
        this.toast.show({
          title: nextVal
            ? 'QR Check-In enabled for this tournament.'
            : 'QR Check-In disabled. Draws, scheduling & match progression continue uninterrupted.',
          tone: 'success',
        });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Could not update check-in setting.', tone: 'error' }),
    });
  }

  protected duplicate(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.detail()?.id;
    if (!orgId || !id) return;
    this.api.duplicateTournament(orgId, id).subscribe({
      next: (copy) => {
        this.toast.show({ title: 'Tournament duplicated cleanly as Draft.', tone: 'success' });
        void this.router.navigate(['/app/tournaments', copy.id, 'overview']);
      },
    });
  }

  protected confirmDelete(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.detail()?.id;
    if (!orgId || !id || this.deleting()) return;
    this.deleting.set(true);
    this.api.deleteTournament(orgId, id).subscribe({
      next: (res) => {
        this.deleting.set(false);
        this.deleteConfirmOpen.set(false);
        this.toast.show({ title: res.message, tone: 'success' });
        void this.router.navigate(['/app/tournaments']);
      },
      error: (err) => {
        this.deleting.set(false);
        this.toast.show({ title: err?.error?.detail ?? 'Unable to delete tournament.', tone: 'error' });
      },
    });
  }

  protected statusTone(status: string): StatusTone {
    if (status === 'IN_PROGRESS') return 'live';
    if (status === 'PUBLISHED' || status === 'REGISTRATION_OPEN' || status === 'COMPLETED') return 'success';
    if (status === 'DRAFT') return 'warning';
    return 'neutral';
  }
}
