import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import {
  ImportPreviewResponse,
  PlayerDto,
  PlayerRegistrationService,
} from '../../core/players/player-registration.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { MaPlayerAvatarGroupComponent } from '../../shared/ui/ma-player-avatar-group.component';
import { TosFileUploadComponent } from '../../shared/ui/tos-file-upload.component';
import { TosKpiCardComponent } from '../../shared/ui/tos-kpi-card.component';
import { TosModalShellComponent } from '../../shared/ui/tos-modal.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-players-directory-page',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    AdminLayoutComponent,
    TosKpiCardComponent,
    TosStatusBadgeComponent,
    TosModalShellComponent,
    TosFileUploadComponent,
    MaPlayerAvatarGroupComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Players Directory"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-7xl mx-auto space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 class="text-2xl font-bold text-[#06182F]">Player Management</h1>
            <p class="text-sm text-[#64748B]">Organization athlete directory, eligibility status, guardian consent, and bulk CSV import.</p>
          </div>
          <div class="flex flex-wrap gap-2.5">
            <button type="button" class="tos-btn-secondary" (click)="importOpen.set(true)">Import CSV</button>
            <button type="button" class="tos-btn-primary" (click)="addModalOpen.set(true)">+ Add Player</button>
          </div>
        </div>

        <!-- KPI Strip matching 026-player-management-dashboard.png -->
        <section class="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <app-tos-kpi-card label="Total Players" [value]="players().length" tone="blue"><span kpiIcon>👥</span></app-tos-kpi-card>
          <app-tos-kpi-card label="Verified" [value]="verifiedCount()" tone="green"><span kpiIcon>✓</span></app-tos-kpi-card>
          <app-tos-kpi-card label="Pending Review" [value]="pendingCount()" tone="amber"><span kpiIcon>🕒</span></app-tos-kpi-card>
          <app-tos-kpi-card label="Minors (U18)" [value]="minorCount()" tone="purple"><span kpiIcon>🛡</span></app-tos-kpi-card>
        </section>

        <!-- Filter & Search -->
        <div class="tos-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap gap-2">
            @for (tab of ['ALL', 'VERIFIED', 'PENDING', 'REJECTED']; track tab) {
              <button
                type="button"
                class="rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                [class]="statusFilter() === tab ? 'bg-[#0755FF] text-white' : 'bg-[#F1F5F9] text-[#475569]'"
                (click)="setStatus(tab)"
              >
                {{ tab }}
              </button>
            }
          </div>
          <input
            type="search"
            class="tos-input w-full sm:w-64"
            placeholder="Search name, email or PID..."
            [(ngModel)]="searchText"
            (ngModelChange)="loadPlayers()"
          />
        </div>

        <!-- Table -->
        <section class="tos-card overflow-x-auto">
          <table class="w-full text-sm text-left">
            <thead class="text-xs uppercase text-[#64748B] bg-[#F8FAFC] border-b border-[#E2E8F0]">
              <tr>
                <th class="px-4 py-3">Player</th>
                <th class="px-4 py-3">Email / Phone</th>
                <th class="px-4 py-3">Gender</th>
                <th class="px-4 py-3">Club</th>
                <th class="px-4 py-3">Minor / Consent</th>
                <th class="px-4 py-3">Verification</th>
                <th class="px-4 py-3 text-right">Profile</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#F1F5F9]">
              @if (players().length === 0) {
                <tr>
                  <td colspan="7" class="px-4 py-10 text-center text-sm text-[#64748B]">
                    No players found in directory yet. Add a player or import a CSV roster.
                  </td>
                </tr>
              } @else {
                @for (p of players(); track p.id) {
                  <tr class="hover:bg-[#F8FAFC]">
                    <td class="px-4 py-3">
                      <div class="flex items-center gap-3">
                        <app-ma-player-avatar-group
                          [players]="[{ playerId: p.id, fullName: p.fullName, photoUrl: p.photoUrl ?? null }]"
                          [fallbackName]="p.fullName"
                          size="sm"
                          theme="light"
                        />
                        <div>
                          <p class="font-semibold text-[#0F172A]">{{ p.fullName }}</p>
                          <p class="text-[11px] font-mono text-[#64748B]">{{ p.playerCode }}</p>
                        </div>
                      </div>
                    </td>
                    <td class="px-4 py-3 text-xs text-[#475569]">
                      <p>{{ p.email || '—' }}</p>
                      <p class="text-[#94A3B8]">{{ p.phone || '' }}</p>
                    </td>
                    <td class="px-4 py-3 text-xs font-semibold">{{ p.gender }}</td>
                    <td class="px-4 py-3 text-xs text-[#475569]">{{ p.clubName || 'Independent' }}</td>
                    <td class="px-4 py-3 text-xs">
                      @if (p.minor) {
                        <app-tos-status-badge
                          [label]="p.guardianConsentRecorded ? 'Minor · Consent OK' : 'Minor · Consent Missing'"
                          [tone]="p.guardianConsentRecorded ? 'success' : 'warning'"
                        />
                      } @else {
                        <span class="text-[#64748B]">Adult</span>
                      }
                    </td>
                    <td class="px-4 py-3">
                      <app-tos-status-badge
                        [label]="p.verificationStatus"
                        [tone]="p.verificationStatus === 'VERIFIED' ? 'success' : (p.verificationStatus === 'REJECTED' ? 'danger' : 'warning')"
                      />
                    </td>
                    <td class="px-4 py-3 text-right">
                      <a [routerLink]="['/app/players', p.id]" class="text-xs font-semibold text-[#0755FF] hover:underline">
                        View / Manage →
                      </a>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </section>
      </div>
    </app-admin-layout>

    <!-- Add Player Modal -->
    <app-tos-modal-shell
      [open]="addModalOpen()"
      title="Add Athlete to Directory"
      subtitle="Create a verified player record scoped to your active organization"
      (closed)="addModalOpen.set(false)"
    >
      <form [formGroup]="addForm" (ngSubmit)="submitPlayer()" class="space-y-3">
        <div>
          <label for="p-name" class="block text-xs font-semibold text-[#334155] mb-1">Full Name *</label>
          <input id="p-name" type="text" class="tos-input" formControlName="fullName" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="p-email" class="block text-xs font-semibold text-[#334155] mb-1">Email</label>
            <input id="p-email" type="email" class="tos-input" formControlName="email" />
          </div>
          <div>
            <label for="p-phone" class="block text-xs font-semibold text-[#334155] mb-1">Phone</label>
            <input id="p-phone" type="text" class="tos-input" formControlName="phone" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="p-gender" class="block text-xs font-semibold text-[#334155] mb-1">Gender *</label>
            <select id="p-gender" class="tos-input" formControlName="gender">
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div>
            <label for="p-dob" class="block text-xs font-semibold text-[#334155] mb-1">Date of Birth</label>
            <input id="p-dob" type="date" class="tos-input" formControlName="dateOfBirth" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="p-club" class="block text-xs font-semibold text-[#334155] mb-1">Club / Academy</label>
            <input id="p-club" type="text" class="tos-input" formControlName="clubName" />
          </div>
          <div>
            <label for="p-guardian" class="block text-xs font-semibold text-[#334155] mb-1">Guardian Name (if under 18)</label>
            <input id="p-guardian" type="text" class="tos-input" formControlName="guardianName" />
          </div>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="tos-btn-secondary" (click)="addModalOpen.set(false)">Cancel</button>
          <button type="submit" class="tos-btn-primary" [disabled]="addForm.invalid">Add Player</button>
        </div>
      </form>
    </app-tos-modal-shell>

    <!-- 2-Step Bulk CSV Import Modal -->
    <app-tos-modal-shell
      [open]="importOpen()"
      title="Bulk Player CSV Import"
      subtitle="Two-step dry-run validation with formula & XSS sanitization preview (columns: full_name,email,phone,gender,club_name)"
      (closed)="importOpen.set(false)"
    >
      <div class="space-y-4">
        <app-tos-file-upload
          label="Select CSV Roster File (.csv)"
          accept=".csv,text/csv"
          (fileSelected)="onCsvSelected($event)"
        />

        @if (importPreview(); as prev) {
          <div class="rounded-xl border border-[#E2E8F0] p-3 bg-[#F8FAFC] text-xs flex justify-between">
            <span>Total rows: <strong>{{ prev.totalRows }}</strong></span>
            <span class="text-[#15803D]">Valid: <strong>{{ prev.validRows }}</strong></span>
            <span class="text-[#DC2626]">Rejected/Dup: <strong>{{ prev.errorRows }}</strong></span>
          </div>

          <ul class="max-h-48 overflow-y-auto divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl text-xs">
            @for (r of prev.rows; track r.rowNumber) {
              <li class="px-3 py-2 flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <p class="font-semibold text-[#0F172A] truncate">Row {{ r.rowNumber }}: {{ r.fullName || '(blank)' }}</p>
                  <p class="text-[#64748B] truncate">{{ r.message }}</p>
                </div>
                <app-tos-status-badge [label]="r.status" [tone]="r.status === 'VALID' || r.status === 'IMPORTED' ? 'success' : 'danger'" />
              </li>
            }
          </ul>

          <div class="flex justify-end gap-2">
            <button type="button" class="tos-btn-secondary" (click)="importOpen.set(false)">Close</button>
            <button type="button" class="tos-btn-primary" [disabled]="prev.validRows === 0" (click)="commitImport()">
              Import {{ prev.validRows }} Valid Players
            </button>
          </div>
        }
      </div>
    </app-tos-modal-shell>
  `,
})
export class PlayersDirectoryPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(PlayerRegistrationService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(TosToastService);

  protected readonly players = signal<PlayerDto[]>([]);
  protected readonly statusFilter = signal('ALL');
  protected readonly addModalOpen = signal(false);
  protected readonly importOpen = signal(false);
  protected readonly importPreview = signal<ImportPreviewResponse | null>(null);
  protected selectedCsvFile: File | null = null;
  protected searchText = '';

  protected readonly verifiedCount = computed(() => this.players().filter((p) => p.verificationStatus === 'VERIFIED').length);
  protected readonly pendingCount = computed(() => this.players().filter((p) => p.verificationStatus === 'PENDING').length);
  protected readonly minorCount = computed(() => this.players().filter((p) => p.minor).length);

  protected readonly addForm = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.maxLength(140)]],
    email: ['', Validators.email],
    phone: [''],
    gender: ['MALE', Validators.required],
    dateOfBirth: [''],
    clubName: [''],
    guardianName: [''],
  });

  ngOnInit(): void {
    this.loadPlayers();
  }

  protected setStatus(st: string): void {
    this.statusFilter.set(st);
    this.loadPlayers();
  }

  protected loadPlayers(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.api.listPlayers(orgId, this.searchText, this.statusFilter()).subscribe((list) => this.players.set(list));
  }

  protected submitPlayer(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId || this.addForm.invalid) return;
    const v = this.addForm.getRawValue();
    this.api
      .createPlayer(orgId, {
        ...v,
        dateOfBirth: v.dateOfBirth || null,
      })
      .subscribe({
        next: () => {
          this.addModalOpen.set(false);
          this.addForm.reset({ gender: 'MALE' });
          this.toast.show({ title: 'Player added to directory.', tone: 'success' });
          this.loadPlayers();
        },
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Unable to add player.', tone: 'error' }),
      });
  }

  protected onCsvSelected(file: File): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.selectedCsvFile = file;
    this.api.previewCsvImport(orgId, file).subscribe({
      next: (res) => this.importPreview.set(res),
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Invalid CSV file.', tone: 'error' }),
    });
  }

  protected commitImport(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId || !this.selectedCsvFile) return;
    this.api.commitCsvImport(orgId, this.selectedCsvFile).subscribe({
      next: (res) => {
        this.importPreview.set(res);
        this.toast.show({ title: `Imported ${res.validRows} players cleanly.`, tone: 'success' });
        this.loadPlayers();
      },
    });
  }
}
