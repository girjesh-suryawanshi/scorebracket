import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { PlayerDto, PlayerRegistrationService } from '../../core/players/player-registration.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-player-profile-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, AdminLayoutComponent, TosStatusBadgeComponent],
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
              <div class="flex items-center gap-3">
                <h1 class="text-2xl font-bold text-[#06182F]">{{ p.fullName }}</h1>
                <app-tos-status-badge
                  [label]="p.verificationStatus"
                  [tone]="p.verificationStatus === 'VERIFIED' ? 'success' : 'warning'"
                />
              </div>
              <p class="text-xs font-mono text-[#64748B]">{{ p.playerCode }} · {{ p.gender }} · {{ p.clubName || 'Independent' }}</p>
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
