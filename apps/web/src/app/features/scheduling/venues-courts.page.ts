import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { CourtBlockDto, CourtDto, SchedulingApiService, VenueDto } from '../../core/scheduling/scheduling.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosKpiCardComponent } from '../../shared/ui/tos-kpi-card.component';
import { TosModalShellComponent } from '../../shared/ui/tos-modal.component';
import { TosStatePanelComponent } from '../../shared/ui/tos-state-panel.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-venues-courts-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    AdminLayoutComponent,
    TosKpiCardComponent,
    TosStatusBadgeComponent,
    TosStatePanelComponent,
    TosModalShellComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Venues & Courts"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-7xl mx-auto space-y-5">
        <!-- Hero Header matching 008-venues-courts-dashboard.png / 029-venue-management.png -->
        <section class="rounded-2xl bg-gradient-to-r from-[#06182F] via-[#0B2D5B] to-[#0755FF] text-white p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p class="text-xs text-[#00DCE5] font-semibold">Facility &amp; Arena Operations</p>
            <h1 class="text-2xl font-bold">Venues &amp; Courts</h1>
            <p class="text-xs text-slate-200 mt-1">Manage tournament arenas, badminton courts, court status, and maintenance blocks.</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="rounded-lg bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-semibold cursor-pointer" (click)="openBlockModal()">
              + Maintenance / Break Block
            </button>
            <button type="button" class="rounded-lg bg-white text-[#06182F] hover:bg-slate-100 px-4 py-2 text-xs font-bold cursor-pointer" (click)="venueModalOpen.set(true)">
              + Add Venue
            </button>
          </div>
        </section>

        <!-- KPI Strip matching 008 / 029 -->
        <section class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <app-tos-kpi-card label="Venues" [value]="venues().length" tone="blue"><span kpiIcon>🏟</span></app-tos-kpi-card>
          <app-tos-kpi-card label="Total Courts" [value]="courts().length" tone="purple"><span kpiIcon>🏸</span></app-tos-kpi-card>
          <app-tos-kpi-card label="Available" [value]="availableCourtsCount()" tone="green"><span kpiIcon>✓</span></app-tos-kpi-card>
          <app-tos-kpi-card label="In Use" [value]="inUseCourtsCount()" tone="cyan"><span kpiIcon>⚡</span></app-tos-kpi-card>
          <app-tos-kpi-card label="Maintenance" [value]="maintenanceCourtsCount()" tone="amber"><span kpiIcon>🛠</span></app-tos-kpi-card>
          <app-tos-kpi-card label="Blocks" [value]="blocks().length" tone="red"><span kpiIcon>⏱</span></app-tos-kpi-card>
        </section>

        @if (venues().length === 0 && !loading()) {
          <app-tos-state-panel
            title="No venues configured yet"
            description="Create your primary badminton hall or indoor stadium and add courts before auto-scheduling matches."
            actionLabel="Add Primary Venue"
            (action)="venueModalOpen.set(true)"
          />
        } @else {
          <div class="grid gap-4 lg:grid-cols-12 items-start">
            <!-- Left: Venues Selector List (4 cols) -->
            <section class="min-w-0 lg:col-span-4 tos-card p-5 space-y-3">
              <div class="flex items-center justify-between">
                <h2 class="text-sm font-bold text-[#0F172A]">Venues ({{ venues().length }})</h2>
                <button type="button" class="text-xs font-semibold text-[#0755FF] hover:underline cursor-pointer" (click)="venueModalOpen.set(true)">
                  + New
                </button>
              </div>
              <div class="space-y-2">
                @for (v of venues(); track v.id) {
                  <button
                    type="button"
                    class="w-full text-left rounded-xl border p-3.5 cursor-pointer transition-all"
                    [class]="selectedVenueId() === v.id ? 'border-[#0755FF] bg-[#EFF6FF]' : 'border-[#E2E8F0] hover:bg-[#F8FAFC]'"
                    (click)="selectVenue(v.id)"
                  >
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <p class="text-sm font-bold text-[#0F172A]">{{ v.name }}</p>
                        <p class="text-xs text-[#64748B]">{{ v.city }}, {{ v.country }}</p>
                      </div>
                      <app-tos-status-badge [label]="v.primary ? 'Primary' : v.status" [tone]="v.primary ? 'info' : 'success'" />
                    </div>
                    <p class="text-[11px] font-semibold text-[#334155] mt-2">
                      {{ v.activeCourtCount }} / {{ v.courtCount }} active courts · {{ v.timezone }}
                    </p>
                  </button>
                }
              </div>
            </section>

            <!-- Right: Court Cards + Layout + Blocks (8 cols matching 008/029) -->
            <section class="min-w-0 lg:col-span-8 space-y-4">
              @if (selectedVenue(); as sv) {
                <div class="tos-card p-5 space-y-4">
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 class="text-base font-bold text-[#0F172A]">Courts — {{ sv.name }}</h2>
                      <p class="text-xs text-[#64748B]">{{ sv.addressLine || sv.city }} · {{ venueCourts().length }} configured court(s)</p>
                    </div>
                    <button type="button" class="tos-btn-primary text-xs px-3.5 py-2 cursor-pointer" (click)="courtModalOpen.set(true)">
                      + Add Court
                    </button>
                  </div>

                  @if (venueCourts().length === 0) {
                    <p class="text-xs text-[#64748B] py-4">No courts in this venue yet. Add Court 1, Court 2, etc.</p>
                  } @else {
                    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      @for (c of venueCourts(); track c.id) {
                        <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5">
                          <div class="flex items-start justify-between gap-2">
                            <div>
                              <p class="text-sm font-bold text-[#0F172A]">{{ c.name }}</p>
                              <p class="text-[11px] text-[#64748B]">{{ c.hallName || 'Main Hall' }} · {{ c.courtType }}</p>
                            </div>
                            <app-tos-status-badge
                              [label]="c.status"
                              [tone]="c.status === 'AVAILABLE' ? 'success' : c.status === 'IN_USE' ? 'info' : 'warning'"
                            />
                          </div>
                          <!-- Mini Badminton Court Wireframe Diagram matching 029 -->
                          <div class="h-12 rounded-lg border-2 flex items-center justify-center text-[10px] font-bold tracking-wider uppercase"
                               [class]="c.status === 'MAINTENANCE' || c.status === 'UNAVAILABLE' ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-emerald-300 bg-emerald-50 text-emerald-800'">
                            C{{ c.courtNumber }} · {{ c.status }}
                          </div>
                          <div class="flex flex-wrap gap-1.5">
                            <button type="button" class="rounded border border-[#CBD5E1] bg-white px-2 py-1 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer" (click)="setCourtStatus(c, 'AVAILABLE')">
                              Available
                            </button>
                            <button type="button" class="rounded border border-[#CBD5E1] bg-white px-2 py-1 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer" (click)="setCourtStatus(c, 'MAINTENANCE')">
                              Maintenance
                            </button>
                          </div>
                        </div>
                      }
                    </div>
                  }
                </div>
              }

              <!-- Court Maintenance / Break Blocks -->
              <div class="tos-card p-5 space-y-3">
                <div class="flex items-center justify-between">
                  <h2 class="text-sm font-bold text-[#0F172A]">Scheduled Court Blocks ({{ blocks().length }})</h2>
                </div>
                @if (blocks().length === 0) {
                  <p class="text-xs text-[#64748B]">No maintenance or lunch blocks added.</p>
                } @else {
                  <div class="divide-y divide-[#F1F5F9] text-xs">
                    @for (b of blocks(); track b.id) {
                      <div class="py-2 flex items-center justify-between gap-3">
                        <div>
                          <span class="font-bold text-[#0F172A]">{{ b.title }}</span>
                          <span class="text-[#64748B] ml-2">{{ b.blockType }}</span>
                        </div>
                        <span class="font-mono text-[11px] text-[#334155]">{{ b.blockStart }} → {{ b.blockEnd }}</span>
                      </div>
                    }
                  </div>
                }
              </div>
            </section>
          </div>
        }
      </div>

      <!-- Create Venue Modal -->
      <app-tos-modal-shell [open]="venueModalOpen()" title="Add Badminton Venue" subtitle="Register an arena or sports complex" (closed)="venueModalOpen.set(false)">
        <form [formGroup]="venueForm" (ngSubmit)="submitVenue()" class="space-y-3 text-sm">
          <div>
            <label for="vc-venue-name" class="block text-xs font-semibold text-[#334155] mb-1">Venue Name</label>
            <input id="vc-venue-name" type="text" formControlName="name" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" placeholder="e.g. Shiv Chhatrapati Sports Complex" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="vc-venue-city" class="block text-xs font-semibold text-[#334155] mb-1">City</label>
              <input id="vc-venue-city" type="text" formControlName="city" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" placeholder="Pune" />
            </div>
            <div>
              <label for="vc-venue-tz" class="block text-xs font-semibold text-[#334155] mb-1">Timezone</label>
              <input id="vc-venue-tz" type="text" formControlName="timezone" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label for="vc-venue-addr" class="block text-xs font-semibold text-[#334155] mb-1">Address</label>
            <input id="vc-venue-addr" type="text" formControlName="addressLine" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" placeholder="Mahalunge Balewadi, Pune" />
          </div>
          <label class="flex items-center gap-2 text-xs font-semibold text-[#334155]">
            <input type="checkbox" formControlName="primary" /> Set as Primary Venue
          </label>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="tos-btn-secondary text-xs px-3 py-2 cursor-pointer" (click)="venueModalOpen.set(false)">Cancel</button>
            <button type="submit" [disabled]="venueForm.invalid" class="tos-btn-primary text-xs px-4 py-2 cursor-pointer">Save Venue</button>
          </div>
        </form>
      </app-tos-modal-shell>

      <!-- Create Court Modal -->
      <app-tos-modal-shell [open]="courtModalOpen()" title="Add Badminton Court" subtitle="Assign court number, hall, and court type" (closed)="courtModalOpen.set(false)">
        <form [formGroup]="courtForm" (ngSubmit)="submitCourt()" class="space-y-3 text-sm">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="vc-court-name" class="block text-xs font-semibold text-[#334155] mb-1">Court Name</label>
              <input id="vc-court-name" type="text" formControlName="name" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" placeholder="Court 1" />
            </div>
            <div>
              <label for="vc-court-num" class="block text-xs font-semibold text-[#334155] mb-1">Court Number</label>
              <input id="vc-court-num" type="number" min="1" formControlName="courtNumber" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
            </div>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="vc-court-hall" class="block text-xs font-semibold text-[#334155] mb-1">Hall Name</label>
              <input id="vc-court-hall" type="text" formControlName="hallName" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" placeholder="Main Arena" />
            </div>
            <div>
              <label for="vc-court-type" class="block text-xs font-semibold text-[#334155] mb-1">Court Type</label>
              <select id="vc-court-type" formControlName="courtType" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm">
                <option value="STANDARD">Standard</option>
                <option value="SHOW_COURT">Show Court</option>
                <option value="PRACTICE">Practice</option>
              </select>
            </div>
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="tos-btn-secondary text-xs px-3 py-2 cursor-pointer" (click)="courtModalOpen.set(false)">Cancel</button>
            <button type="submit" [disabled]="courtForm.invalid" class="tos-btn-primary text-xs px-4 py-2 cursor-pointer">Save Court</button>
          </div>
        </form>
      </app-tos-modal-shell>

      <!-- Court Block Modal -->
      <app-tos-modal-shell [open]="blockModalOpen()" title="Add Court Block" subtitle="Block time slots for lunch break or maintenance" (closed)="blockModalOpen.set(false)">
        <form [formGroup]="blockForm" (ngSubmit)="submitBlock()" class="space-y-3 text-sm">
          <div>
            <label for="vc-block-court" class="block text-xs font-semibold text-[#334155] mb-1">Court</label>
            <select id="vc-block-court" formControlName="courtId" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm">
              @for (c of courts(); track c.id) {
                <option [value]="c.id">{{ c.name }} ({{ c.hallName || 'Hall' }})</option>
              }
            </select>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="vc-block-title" class="block text-xs font-semibold text-[#334155] mb-1">Title</label>
              <input id="vc-block-title" type="text" formControlName="title" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" placeholder="Lunch Break" />
            </div>
            <div>
              <label for="vc-block-type" class="block text-xs font-semibold text-[#334155] mb-1">Type</label>
              <select id="vc-block-type" formControlName="blockType" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm">
                <option value="BREAK">Break</option>
                <option value="MAINTENANCE">Maintenance</option>
                <option value="BUFFER">Buffer</option>
              </select>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="vc-block-start" class="block text-xs font-semibold text-[#334155] mb-1">Start (ISO UTC)</label>
              <input id="vc-block-start" type="text" formControlName="blockStart" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs font-mono" />
            </div>
            <div>
              <label for="vc-block-end" class="block text-xs font-semibold text-[#334155] mb-1">End (ISO UTC)</label>
              <input id="vc-block-end" type="text" formControlName="blockEnd" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs font-mono" />
            </div>
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="tos-btn-secondary text-xs px-3 py-2 cursor-pointer" (click)="blockModalOpen.set(false)">Cancel</button>
            <button type="submit" [disabled]="blockForm.invalid" class="tos-btn-primary text-xs px-4 py-2 cursor-pointer">Save Block</button>
          </div>
        </form>
      </app-tos-modal-shell>
    </app-admin-layout>
  `,
})
export class VenuesCourtsPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(SchedulingApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(TosToastService);

  protected readonly loading = signal(true);
  protected readonly venues = signal<VenueDto[]>([]);
  protected readonly courts = signal<CourtDto[]>([]);
  protected readonly blocks = signal<CourtBlockDto[]>([]);
  protected readonly selectedVenueId = signal<string | null>(null);

  protected readonly venueModalOpen = signal(false);
  protected readonly courtModalOpen = signal(false);
  protected readonly blockModalOpen = signal(false);

  protected readonly selectedVenue = computed(
    () => this.venues().find((v) => v.id === this.selectedVenueId()) ?? this.venues()[0] ?? null,
  );
  protected readonly venueCourts = computed(() => {
    const vid = this.selectedVenue()?.id;
    return vid ? this.courts().filter((c) => c.venueId === vid) : [];
  });
  protected readonly availableCourtsCount = computed(
    () => this.courts().filter((c) => c.status === 'AVAILABLE').length,
  );
  protected readonly inUseCourtsCount = computed(
    () => this.courts().filter((c) => c.status === 'IN_USE').length,
  );
  protected readonly maintenanceCourtsCount = computed(
    () => this.courts().filter((c) => c.status === 'MAINTENANCE' || c.status === 'UNAVAILABLE').length,
  );

  protected readonly venueForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    city: ['Pune', Validators.required],
    addressLine: [''],
    timezone: ['Asia/Kolkata'],
    primary: [true],
  });

  protected readonly courtForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    courtNumber: [1, [Validators.required, Validators.min(1)]],
    hallName: ['Main Arena'],
    courtType: ['STANDARD'],
  });

  protected readonly blockForm = this.fb.nonNullable.group({
    courtId: ['', Validators.required],
    title: ['Lunch Break', Validators.required],
    blockType: ['BREAK'],
    blockStart: ['2026-12-10T12:00:00Z', Validators.required],
    blockEnd: ['2026-12-10T13:00:00Z', Validators.required],
  });

  ngOnInit(): void {
    const routeVid = this.route.snapshot.paramMap.get('venueId');
    if (routeVid) this.selectedVenueId.set(routeVid);
    this.refresh();
  }

  protected refresh(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.api.listVenues(orgId).subscribe((vList) => {
      this.venues.set(vList);
      if (!this.selectedVenueId() && vList.length > 0) {
        this.selectedVenueId.set(vList[0].id);
      }
      this.loading.set(false);
    });
    this.api.listOrgCourts(orgId).subscribe((cList) => this.courts.set(cList));
    this.api.listBlocks(orgId).subscribe((bList) => this.blocks.set(bList));
  }

  protected selectVenue(id: string): void {
    this.selectedVenueId.set(id);
  }

  protected submitVenue(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId || this.venueForm.invalid) return;
    this.api.createVenue(orgId, this.venueForm.getRawValue()).subscribe({
      next: (v) => {
        this.venueModalOpen.set(false);
        this.selectedVenueId.set(v.id);
        this.venueForm.reset({ name: '', city: 'Pune', addressLine: '', timezone: 'Asia/Kolkata', primary: false });
        this.toast.show({ title: `Venue "${v.name}" created.`, tone: 'success' });
        this.refresh();
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Failed to create venue.', tone: 'error' }),
    });
  }

  protected submitCourt(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const sv = this.selectedVenue();
    if (!orgId || !sv || this.courtForm.invalid) return;
    this.api.createCourt(orgId, sv.id, this.courtForm.getRawValue()).subscribe({
      next: (c) => {
        this.courtModalOpen.set(false);
        this.courtForm.reset({ name: '', courtNumber: this.venueCourts().length + 2, hallName: 'Main Arena', courtType: 'STANDARD' });
        this.toast.show({ title: `Court "${c.name}" added.`, tone: 'success' });
        this.refresh();
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Failed to add court.', tone: 'error' }),
    });
  }

  protected setCourtStatus(court: CourtDto, status: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.api.updateCourtStatus(orgId, court.id, status).subscribe({
      next: () => {
        this.toast.show({ title: `${court.name} marked ${status}.`, tone: 'success' });
        this.refresh();
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Failed to update status.', tone: 'error' }),
    });
  }

  protected openBlockModal(): void {
    const firstCourt = this.courts()[0];
    if (!firstCourt) {
      this.toast.show({ title: 'Add at least one court first.', tone: 'warning' });
      return;
    }
    this.blockForm.patchValue({ courtId: firstCourt.id });
    this.blockModalOpen.set(true);
  }

  protected submitBlock(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId || this.blockForm.invalid) return;
    const raw = this.blockForm.getRawValue();
    this.api
      .addBlock(orgId, raw.courtId, {
        title: raw.title,
        blockType: raw.blockType,
        blockStart: raw.blockStart,
        blockEnd: raw.blockEnd,
      })
      .subscribe({
        next: () => {
          this.blockModalOpen.set(false);
          this.toast.show({ title: 'Court block added.', tone: 'success' });
          this.refresh();
        },
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Failed to add court block.', tone: 'error' }),
      });
  }
}
