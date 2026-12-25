import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ViewportService } from '../../core/layout/viewport.service';
import {
  PlayerDto,
  PlayerRegistrationService,
} from '../../core/players/player-registration.service';
import { CategoryDto, TournamentApiService, TournamentSummaryDto } from '../../core/tournaments/tournament.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { MaCsvImportModalComponent } from '../../shared/ui/ma-csv-import-modal.component';
import { MaPlayerAvatarGroupComponent } from '../../shared/ui/ma-player-avatar-group.component';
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
    MaCsvImportModalComponent,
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
            <button type="button" class="tos-btn-secondary cursor-pointer" (click)="importOpen.set(true)">Import CSV</button>
            <button type="button" class="tos-btn-secondary cursor-pointer" (click)="openDoublesModal()">+ Add Doubles Team</button>
            <button type="button" class="tos-btn-primary cursor-pointer" (click)="addModalOpen.set(true)">+ Add Player</button>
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

        <!-- Adaptive Directory: Cards on Mobile/Tablet, Full Table on Desktop -->
        <section class="tos-card overflow-hidden">
          @if (viewport.isBelowLg()) {
            <!-- Mobile & Small Tablet Cards (< lg) -->
            <div class="divide-y divide-[#E2E8F0]">
            @if (players().length === 0) {
              <div class="px-4 py-10 text-center text-sm text-[#64748B]">
                No players found in directory yet. Add a player or import a CSV roster.
              </div>
            } @else {
              @for (p of players(); track p.id) {
                <div class="p-4 space-y-3 bg-white">
                  <div class="flex items-start justify-between gap-3">
                    <div class="flex items-center gap-3 min-w-0">
                      <app-ma-player-avatar-group
                        [players]="[{ playerId: p.id, fullName: p.fullName, photoUrl: p.photoUrl ?? null }]"
                        [fallbackName]="p.fullName"
                        size="sm"
                        theme="light"
                      />
                      <div class="min-w-0">
                        <p class="font-bold text-sm text-[#0F172A] truncate">{{ p.fullName }}</p>
                        <p class="text-[11px] font-mono text-[#64748B]">{{ p.playerCode }} · {{ p.gender }}</p>
                      </div>
                    </div>
                    <app-tos-status-badge
                      [label]="p.verificationStatus"
                      [tone]="p.verificationStatus === 'VERIFIED' ? 'success' : (p.verificationStatus === 'REJECTED' ? 'danger' : 'warning')"
                    />
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-[#475569]">
                    <p class="truncate"><span class="font-semibold text-[#64748B]">Contact:</span> {{ p.email || '—' }} {{ p.phone ? '· ' + p.phone : '' }}</p>
                    <p class="truncate"><span class="font-semibold text-[#64748B]">Club:</span> {{ p.clubName || 'Independent' }}</p>
                  </div>
                  <div class="flex items-center justify-between gap-2 pt-1">
                    <div class="text-xs">
                      @if (p.minor) {
                        <app-tos-status-badge
                          [label]="p.guardianConsentRecorded ? 'Minor · Consent OK' : 'Minor · Consent Missing'"
                          [tone]="p.guardianConsentRecorded ? 'success' : 'warning'"
                        />
                      } @else {
                        <span class="text-[#64748B]">Adult</span>
                      }
                    </div>
                    <a [routerLink]="['/app/players', p.id]" class="tos-btn-secondary !min-h-[44px] px-3 text-xs text-[#0755FF]">
                      View / Manage →
                    </a>
                  </div>
                </div>
              }
            }
          </div>
          } @else {
            <!-- Desktop Full Table (>= lg) -->
            <div class="overflow-x-auto">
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
          </div>
          }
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

    <!-- Add Doubles / Mixed Doubles Team Modal -->
    <app-tos-modal-shell
      [open]="doublesModalOpen()"
      title="Register Doubles / Mixed Doubles Team"
      subtitle="Enroll a 2-player pair into a tournament Doubles or Mixed Doubles category directly"
      (closed)="doublesModalOpen.set(false)"
    >
      <div class="space-y-3 text-xs">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label for="dbl-tid" class="block font-semibold text-[#334155] mb-1">Tournament *</label>
            <select id="dbl-tid" class="tos-input" [(ngModel)]="dblTournamentId" (ngModelChange)="onDblTournamentChanged($event)">
              @for (t of tournaments(); track t.id) {
                <option [value]="t.id">{{ t.name }}</option>
              }
            </select>
          </div>
          <div>
            <label for="dbl-cid" class="block font-semibold text-[#334155] mb-1">Doubles Category *</label>
            <select id="dbl-cid" class="tos-input" [(ngModel)]="dblCategoryId">
              @for (c of dblCategories(); track c.id) {
                <option [value]="c.id">{{ c.name }} ({{ c.discipline }})</option>
              }
            </select>
          </div>
        </div>
        @if (dblCategories().length === 0) {
          <p class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
            Selected tournament has no active Doubles or Mixed Doubles categories yet.
          </p>
        }
        <div>
          <label for="dbl-tname" class="block font-semibold text-[#334155] mb-1">Team Name (Optional)</label>
          <input id="dbl-tname" type="text" class="tos-input" [(ngModel)]="dblTeamName" placeholder="e.g. Indore Strikers" />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label for="dbl-p1" class="block font-semibold text-[#334155] mb-1">Player 1 *</label>
            <select id="dbl-p1" class="tos-input" [(ngModel)]="dblPlayer1Id">
              <option value="">-- Select Player 1 --</option>
              @for (p of players(); track p.id) {
                <option [value]="p.id">{{ p.fullName }} ({{ p.gender }})</option>
              }
            </select>
          </div>
          <div>
            <label for="dbl-p2" class="block font-semibold text-[#334155] mb-1">Player 2 (Partner) *</label>
            <select id="dbl-p2" class="tos-input" [(ngModel)]="dblPlayer2Id">
              <option value="">-- Select Player 2 --</option>
              @for (p of players(); track p.id) {
                <option [value]="p.id">{{ p.fullName }} ({{ p.gender }})</option>
              }
            </select>
          </div>
        </div>
        @if (dblValidationWarning(); as warn) {
          <div class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 font-semibold text-[#DC2626]">
            {{ warn }}
          </div>
        }
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="tos-btn-secondary cursor-pointer" (click)="doublesModalOpen.set(false)">Cancel</button>
          <button
            type="button"
            class="tos-btn-primary cursor-pointer"
            [disabled]="!dblCategoryId || !dblPlayer1Id || !dblPlayer2Id || !!dblValidationWarning()"
            (click)="submitDoublesTeam()"
          >
            Register Doubles Team
          </button>
        </div>
      </div>
    </app-tos-modal-shell>

    <!-- Intelligent CSV Roster & Tournament Import Modal -->
    @if (auth.activeOrganization()?.id; as oid) {
      <app-ma-csv-import-modal
        [open]="importOpen()"
        [orgId]="oid"
        initialScope="DIRECTORY"
        (closed)="importOpen.set(false)"
        (imported)="loadPlayers()"
      />
    }
  `,
})
export class PlayersDirectoryPage implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly viewport = inject(ViewportService);
  private readonly api = inject(PlayerRegistrationService);
  private readonly tourneyApi = inject(TournamentApiService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(TosToastService);

  protected readonly players = signal<PlayerDto[]>([]);
  protected readonly tournaments = signal<TournamentSummaryDto[]>([]);
  protected readonly dblCategories = signal<CategoryDto[]>([]);
  protected readonly statusFilter = signal('ALL');
  protected readonly addModalOpen = signal(false);
  protected readonly doublesModalOpen = signal(false);
  protected readonly importOpen = signal(false);
  protected searchText = '';

  protected dblTournamentId = '';
  protected dblCategoryId = '';
  protected dblTeamName = '';
  protected dblPlayer1Id = '';
  protected dblPlayer2Id = '';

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

  protected openDoublesModal(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.doublesModalOpen.set(true);
    this.tourneyApi.listTournaments(orgId).subscribe((list) => {
      this.tournaments.set(list);
      if (list.length > 0 && !this.dblTournamentId) {
        this.dblTournamentId = list[0].id;
        this.onDblTournamentChanged(list[0].id);
      }
    });
  }

  protected onDblTournamentChanged(tid: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId || !tid) return;
    this.tourneyApi.getTournament(orgId, tid).subscribe((detail) => {
      const dbls = (detail.categories ?? []).filter((c) => c.matchFormat === 'DOUBLES');
      this.dblCategories.set(dbls);
      this.dblCategoryId = dbls[0]?.id ?? '';
    });
  }

  protected dblValidationWarning(): string | null {
    if (!this.dblPlayer1Id || !this.dblPlayer2Id) return null;
    if (this.dblPlayer1Id === this.dblPlayer2Id) return 'Player 1 and Player 2 must be two distinct players.';
    const cat = this.dblCategories().find((c) => c.id === this.dblCategoryId);
    const p1 = this.players().find((p) => p.id === this.dblPlayer1Id);
    const p2 = this.players().find((p) => p.id === this.dblPlayer2Id);
    if (!cat || !p1 || !p2) return null;
    const isMixed = cat.discipline === 'XD' || cat.gender === 'MIXED' || cat.name.toLowerCase().includes('mixed');
    if (isMixed) {
      const ok = (p1.gender === 'MALE' && p2.gender === 'FEMALE') || (p1.gender === 'FEMALE' && p2.gender === 'MALE');
      if (!ok) return `Mixed Doubles requires 1 Male and 1 Female player (selected: ${p1.gender} + ${p2.gender}).`;
    } else if (cat.gender === 'MALE' && (p1.gender !== 'MALE' || p2.gender !== 'MALE')) {
      return `${cat.name} requires two Male players.`;
    } else if (cat.gender === 'FEMALE' && (p1.gender !== 'FEMALE' || p2.gender !== 'FEMALE')) {
      return `${cat.name} requires two Female players.`;
    }
    return null;
  }

  protected submitDoublesTeam(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId || !this.dblTournamentId || !this.dblCategoryId || this.dblValidationWarning()) return;
    this.api
      .createRegistration(orgId, this.dblTournamentId, {
        categoryId: this.dblCategoryId,
        playerId: this.dblPlayer1Id,
        partnerPlayerId: this.dblPlayer2Id,
        teamName: this.dblTeamName.trim() || null,
        autoConfirmPartner: true,
      })
      .subscribe({
        next: (reg) => {
          this.doublesModalOpen.set(false);
          this.dblTeamName = '';
          this.toast.show({ title: `Doubles team registered (${reg.displayParticipant}).`, tone: 'success' });
        },
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Unable to register doubles team.', tone: 'error' }),
      });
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
}
