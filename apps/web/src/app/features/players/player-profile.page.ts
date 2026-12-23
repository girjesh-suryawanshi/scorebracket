import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { PlayerDto, PlayerRegistrationService, PlayerStatsDto } from '../../core/players/player-registration.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { MaPlayerAvatarGroupComponent } from '../../shared/ui/ma-player-avatar-group.component';
import { TosFileUploadComponent } from '../../shared/ui/tos-file-upload.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-player-profile-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, AdminLayoutComponent, TosStatusBadgeComponent, MaPlayerAvatarGroupComponent, TosFileUploadComponent],
  template: `
    <app-admin-layout
      headerTitle="Player Profile"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      @if (player(); as p) {
        <div class="max-w-5xl mx-auto space-y-6">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div class="space-y-1">
              <a routerLink="/app/players" class="text-xs font-semibold text-[#0755FF] hover:underline">← Back to Players</a>
              <div class="flex items-center gap-3.5 pt-1">
                <app-ma-player-avatar-group
                  [players]="[{ playerId: p.id, fullName: p.fullName, photoUrl: p.photoUrl ?? null }]"
                  [fallbackName]="p.fullName"
                  size="lg"
                  theme="light"
                />
                <div>
                  <div class="flex items-center gap-3">
                    <h1 class="text-2xl font-bold text-[#06182F]">{{ p.fullName }}</h1>
                    <app-tos-status-badge
                      [label]="p.verificationStatus"
                      [tone]="p.verificationStatus === 'VERIFIED' ? 'success' : 'warning'"
                    />
                  </div>
                  <p class="text-xs font-mono text-[#64748B] mt-0.5">{{ p.playerCode }} · {{ p.gender }} · {{ p.clubName || 'Independent' }}</p>
                </div>
              </div>
            </div>
            @if (p.verificationStatus !== 'VERIFIED') {
              <button type="button" class="tos-btn-primary" (click)="markVerified()">Verify Athlete</button>
            }
          </div>

          <div class="grid gap-6 lg:grid-cols-12 items-start">
            <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" class="lg:col-span-7 tos-card p-6 space-y-4">
              <h2 class="text-base font-bold text-[#0F172A]">Athlete Details &amp; Rankings</h2>
              <div class="grid gap-4 sm:grid-cols-2">
                <div>
                  <label for="pp-name" class="block text-xs font-semibold text-[#334155] mb-1">Full Name</label>
                  <input id="pp-name" type="text" class="tos-input" formControlName="fullName" />
                </div>
                <div>
                  <label for="pp-email" class="block text-xs font-semibold text-[#334155] mb-1">Email</label>
                  <input id="pp-email" type="email" class="tos-input" formControlName="email" />
                </div>
                <div>
                  <label for="pp-phone" class="block text-xs font-semibold text-[#334155] mb-1">Phone</label>
                  <input id="pp-phone" type="text" class="tos-input" formControlName="phone" />
                </div>
                <div>
                  <label for="pp-club" class="block text-xs font-semibold text-[#334155] mb-1">Club / Academy</label>
                  <input id="pp-club" type="text" class="tos-input" formControlName="clubName" />
                </div>
                <div>
                  <label for="pp-hand" class="block text-xs font-semibold text-[#334155] mb-1">Playing Hand</label>
                  <select id="pp-hand" class="tos-input" formControlName="playingHand">
                    <option value="RIGHT">Right-Handed</option>
                    <option value="LEFT">Left-Handed</option>
                  </select>
                </div>
                <div>
                  <label for="pp-bai" class="block text-xs font-semibold text-[#334155] mb-1">BAI / National ID</label>
                  <input id="pp-bai" type="text" class="tos-input" formControlName="baiId" />
                </div>
              </div>
              <div class="pt-2 border-t border-[#E2E8F0]">
                <app-tos-file-upload
                  label="Athlete Portrait Photo (shown in Live Scoring &amp; Certificates)"
                  hint="PNG, JPEG, or WEBP up to 5 MB"
                  accept="image/png,image/jpeg,image/webp"
                  [maxBytes]="5 * 1024 * 1024"
                  (fileSelected)="uploadPhoto($event)"
                />
              </div>
              <div class="flex justify-end">
                <button type="submit" class="tos-btn-primary">Save Athlete Profile</button>
              </div>
            </form>

            <section class="lg:col-span-5 tos-card p-6 space-y-4">
              <div class="flex items-center justify-between">
                <h2 class="text-base font-bold text-[#0F172A]">Guardian Consent</h2>
                <app-tos-status-badge
                  [label]="p.guardianConsentRecorded ? 'Recorded' : (p.minor ? 'Required' : 'Optional')"
                  [tone]="p.guardianConsentRecorded ? 'success' : (p.minor ? 'warning' : 'neutral')"
                />
              </div>
              <p class="text-xs text-[#64748B]">Minor athletes (under 18) require guardian consent before tournament registration is accepted.</p>

              <form [formGroup]="consentForm" (ngSubmit)="saveConsent()" class="space-y-3">
                <div>
                  <label for="gc-name" class="block text-xs font-semibold text-[#334155] mb-1">Guardian Full Name *</label>
                  <input id="gc-name" type="text" class="tos-input" formControlName="guardianName" />
                </div>
                <div>
                  <label for="gc-phone" class="block text-xs font-semibold text-[#334155] mb-1">Guardian Phone</label>
                  <input id="gc-phone" type="text" class="tos-input" formControlName="guardianPhone" />
                </div>
                <div>
                  <label for="gc-email" class="block text-xs font-semibold text-[#334155] mb-1">Guardian Email</label>
                  <input id="gc-email" type="email" class="tos-input" formControlName="guardianEmail" />
                </div>
                <button type="submit" class="tos-btn-secondary w-full justify-center" [disabled]="consentForm.invalid">
                  Record Guardian Consent
                </button>
              </form>
            </section>
          </div>

          @if (stats(); as st) {
            <div class="grid gap-6 lg:grid-cols-12 items-start">
              <section class="lg:col-span-5 tos-card p-6 space-y-4">
                <div class="flex items-center justify-between">
                  <h2 class="text-base font-bold text-[#0F172A]">ELO &amp; Career Performance</h2>
                  <span class="rounded-full bg-[#EFF6FF] text-[#0755FF] px-3 py-1 text-xs font-mono font-bold">
                    ELO {{ st.eloRating }}
                  </span>
                </div>
                <div class="grid grid-cols-3 gap-2 text-center">
                  <div class="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                    <p class="text-[11px] text-[#64748B]">Played</p>
                    <p class="text-lg font-black text-[#0F172A]">{{ st.matchesPlayed }}</p>
                  </div>
                  <div class="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                    <p class="text-[11px] text-[#64748B]">Won</p>
                    <p class="text-lg font-black text-emerald-600">{{ st.matchesWon }}</p>
                  </div>
                  <div class="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                    <p class="text-[11px] text-[#64748B]">Win %</p>
                    <p class="text-lg font-black text-[#0755FF]">
                      {{ st.matchesPlayed > 0 ? Math.round((st.matchesWon / st.matchesPlayed) * 100) : 0 }}%
                    </p>
                  </div>
                </div>
                @if (st.ratingHistory.length > 0) {
                  <div class="space-y-1.5 text-xs">
                    <p class="font-bold text-[#334155]">Recent Rating Changes</p>
                    @for (h of st.ratingHistory.slice(0, 6); track h.matchId) {
                      <div class="flex items-center justify-between py-1 border-b border-[#F1F5F9]">
                        <span class="font-mono text-[#475569]">{{ h.matchCode }}</span>
                        <span class="font-mono font-bold" [class]="h.delta >= 0 ? 'text-emerald-600' : 'text-red-600'">
                          {{ h.oldElo }} → {{ h.newElo }} ({{ h.delta >= 0 ? '+' + h.delta : h.delta }})
                        </span>
                      </div>
                    }
                  </div>
                }
              </section>

              <section class="lg:col-span-7 tos-card p-6 space-y-3">
                <h2 class="text-base font-bold text-[#0F172A]">Head-to-Head History ({{ st.headToHead.length }} Opponents)</h2>
                @if (st.headToHead.length === 0) {
                  <p class="text-xs text-[#64748B]">No completed head-to-head matches recorded yet.</p>
                } @else {
                  <table class="w-full text-xs text-left">
                    <thead class="uppercase text-[#64748B] border-b border-[#E2E8F0]">
                      <tr>
                        <th class="py-2 pr-2">Opponent</th>
                        <th class="py-2 px-2">Record (W–L)</th>
                        <th class="py-2 pl-2 text-right">Last Score</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-[#F1F5F9]">
                      @for (op of st.headToHead; track op.opponentPlayerId) {
                        <tr>
                          <td class="py-2 pr-2 font-semibold text-[#0F172A]">{{ op.opponentName }}</td>
                          <td class="py-2 px-2 font-mono font-bold text-[#0755FF]">{{ op.wins }} – {{ op.losses }}</td>
                          <td class="py-2 pl-2 text-right font-mono text-[#475569]">{{ op.lastScore || '—' }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                }
              </section>
            </div>
          }
        </div>
      }
    </app-admin-layout>
  `,
})
export class PlayerProfilePage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(PlayerRegistrationService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(TosToastService);

  protected readonly player = signal<PlayerDto | null>(null);
  protected readonly stats = signal<PlayerStatsDto | null>(null);
  protected readonly Math = Math;

  protected readonly profileForm = this.fb.nonNullable.group({
    fullName: ['', Validators.required],
    email: [''],
    phone: [''],
    clubName: [''],
    playingHand: ['RIGHT'],
    baiId: [''],
  });

  protected readonly consentForm = this.fb.nonNullable.group({
    guardianName: ['', Validators.required],
    guardianPhone: [''],
    guardianEmail: [''],
  });

  ngOnInit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const playerId = this.route.snapshot.paramMap.get('playerId');
    if (orgId && playerId) {
      this.api.getPlayer(orgId, playerId).subscribe((p) => this.applyPlayer(p));
      this.api.getPlayerStats(orgId, playerId).subscribe({ next: (s) => this.stats.set(s), error: () => {} });
    }
  }

  protected markVerified(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const p = this.player();
    if (!orgId || !p) return;
    this.api
      .updatePlayer(orgId, p.id, { ...this.profileForm.getRawValue(), gender: p.gender, dateOfBirth: p.dateOfBirth }, 'VERIFIED')
      .subscribe((updated) => {
        this.applyPlayer(updated);
        this.toast.show({ title: 'Athlete verified.', tone: 'success' });
      });
  }

  protected saveProfile(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const p = this.player();
    if (!orgId || !p) return;
    this.api
      .updatePlayer(orgId, p.id, { ...this.profileForm.getRawValue(), gender: p.gender, dateOfBirth: p.dateOfBirth })
      .subscribe((updated) => {
        this.applyPlayer(updated);
        this.toast.show({ title: 'Athlete profile saved.', tone: 'success' });
      });
  }

  protected uploadPhoto(file: File | null): void {
    if (!file) return;
    const orgId = this.auth.activeOrganization()?.id;
    const p = this.player();
    if (!orgId || !p) return;
    this.api.uploadPlayerPhoto(orgId, p.id, file).subscribe({
      next: (updated) => {
        this.applyPlayer(updated);
        this.toast.show({ title: 'Player portrait uploaded.', tone: 'success' });
      },
      error: (err) => {
        this.toast.show({ title: err?.error?.detail ?? 'Unable to upload portrait photo.', tone: 'error' });
      },
    });
  }

  protected saveConsent(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const p = this.player();
    if (!orgId || !p || this.consentForm.invalid) return;
    this.api.recordConsent(orgId, p.id, this.consentForm.getRawValue()).subscribe((updated) => {
      this.applyPlayer(updated);
      this.toast.show({ title: 'Guardian consent recorded.', tone: 'success' });
    });
  }

  private applyPlayer(p: PlayerDto): void {
    this.player.set(p);
    this.profileForm.patchValue({
      fullName: p.fullName,
      email: p.email ?? '',
      phone: p.phone ?? '',
      clubName: p.clubName ?? '',
      playingHand: p.playingHand,
      baiId: p.baiId ?? '',
    });
    this.consentForm.patchValue({
      guardianName: p.guardianName ?? '',
      guardianPhone: p.guardianPhone ?? '',
    });
  }
}
