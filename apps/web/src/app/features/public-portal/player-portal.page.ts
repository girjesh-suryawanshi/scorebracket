import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  PublicPortalApiService,
  PublicPortalLookupDto,
} from '../../core/public/public-portal.service';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';

@Component({
  selector: 'app-player-portal-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, TosBrandLogoComponent, TosStatusBadgeComponent],
  template: `
    <div class="min-h-screen bg-[#F5F7FC] text-[#0F172A]">
      <header class="bg-white border-b border-[#E2E8F0]">
        <div class="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <a routerLink="/"><app-tos-brand-logo theme="light" /></a>
          <a routerLink="/auth/login" class="tos-btn-secondary text-xs px-3 py-1.5">Organizer Login</a>
        </div>
      </header>

      <main class="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <section class="tos-card p-6 space-y-4">
          <div>
            <h1 class="text-xl font-bold text-[#0F172A]">Player Self-Service Portal</h1>
            <p class="text-xs text-[#64748B] mt-1">Check your registration status, upcoming court schedule, and verified certificate codes.</p>
          </div>

          <form [formGroup]="form" (ngSubmit)="lookup()" class="grid sm:grid-cols-3 gap-3 items-end text-sm">
            <div>
              <label for="pp-code" class="block text-xs font-semibold text-[#334155] mb-1">Registration Code</label>
              <input id="pp-code" type="text" formControlName="registrationCode" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm font-mono" placeholder="REG-..." />
            </div>
            <div>
              <label for="pp-email" class="block text-xs font-semibold text-[#334155] mb-1">Registered Email</label>
              <input id="pp-email" type="email" formControlName="email" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" placeholder="player@club.test" />
            </div>
            <button type="submit" [disabled]="form.invalid" class="tos-btn-primary px-4 py-2 text-xs cursor-pointer h-[38px]">
              Lookup Entry
            </button>
          </form>

          @if (error()) {
            <p class="text-xs font-semibold text-red-600">{{ error() }}</p>
          }
        </section>

        @if (data(); as d) {
          <section class="tos-card p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p class="text-xs text-[#0755FF] font-semibold">{{ d.tournamentName }} · {{ d.categoryName }}</p>
                <h2 class="text-lg font-bold text-[#0F172A]">{{ d.participantName }} ({{ d.registrationCode }})</h2>
              </div>
              <div class="flex gap-2">
                <app-tos-status-badge [label]="d.status" [tone]="d.status === 'APPROVED' ? 'success' : 'warning'" />
                <app-tos-status-badge [label]="d.paymentStatus" [tone]="d.paymentStatus === 'PAID' || d.paymentStatus === 'WAIVED' ? 'success' : 'warning'" />
              </div>
            </div>

            <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-wrap items-center justify-between gap-4">
              <div class="flex items-center gap-4">
                <img [src]="passQrUrl(d.registrationCode)" alt="Player QR Check-In Pass" class="w-24 h-24 rounded border border-[#E2E8F0] bg-white" />
                <div class="text-xs space-y-1">
                  <p class="font-bold text-[#0F172A]">Venue QR Check-In Pass</p>
                  <p class="text-[#64748B]">Present this QR code at the venue registration desk.</p>
                </div>
              </div>
              @if (d.status !== 'WITHDRAWN' && d.status !== 'REJECTED') {
                <button type="button" class="rounded-lg border border-red-300 bg-red-50 text-red-700 px-3 py-1.5 text-xs font-semibold cursor-pointer" (click)="requestWithdraw(d.registrationCode)">
                  Request Entry Withdrawal
                </button>
              }
            </div>
            @if (withdrawMessage()) {
              <p class="text-xs font-semibold text-emerald-700">{{ withdrawMessage() }}</p>
            }

            <div class="space-y-2">
              <h3 class="text-sm font-bold text-[#0F172A]">Scheduled Matches ({{ d.matches.length }})</h3>
              @if (d.matches.length === 0) {
                <p class="text-xs text-[#64748B]">No matches drawn/scheduled yet.</p>
              } @else {
                @for (m of d.matches; track m.matchId) {
                  <div class="rounded-lg border border-[#E2E8F0] p-3 text-xs flex justify-between">
                    <span><strong>{{ m.matchCode }}</strong>: {{ m.player1Name }} vs {{ m.player2Name }}</span>
                    <span>{{ m.courtName || 'Court TBD' }}</span>
                  </div>
                }
              }
            </div>

            <div class="space-y-2">
              <h3 class="text-sm font-bold text-[#0F172A]">Certificates ({{ d.certificateCodes.length }})</h3>
              @if (d.certificateCodes.length === 0) {
                <p class="text-xs text-[#64748B]">No certificates issued yet.</p>
              } @else {
                <div class="flex flex-wrap gap-2">
                  @for (code of d.certificateCodes; track code) {
                    <a [routerLink]="['/verify', code]" class="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-mono font-bold text-emerald-800 hover:underline">
                      Verify {{ code }} →
                    </a>
                  }
                </div>
              }
            </div>
          </section>
        }
      </main>
    </div>
  `,
})
export class PlayerPortalPage {
  private readonly api = inject(PublicPortalApiService);
  private readonly fb = inject(FormBuilder);

  protected readonly data = signal<PublicPortalLookupDto | null>(null);
  protected readonly error = signal('');
  protected readonly withdrawMessage = signal('');

  protected readonly form = this.fb.nonNullable.group({
    registrationCode: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
  });

  protected lookup(): void {
    if (this.form.invalid) return;
    this.error.set('');
    this.withdrawMessage.set('');
    const { registrationCode, email } = this.form.getRawValue();
    this.api.lookupPortal(registrationCode, email).subscribe({
      next: (res) => this.data.set(res),
      error: (err) => {
        this.data.set(null);
        this.error.set(err?.error?.detail ?? 'Entry not found.');
      },
    });
  }

  protected passQrUrl(code: string): string {
    return this.api.getPlayerPassQrUrl(code, this.form.controls.email.value);
  }

  protected requestWithdraw(code: string): void {
    this.api
      .requestPublicWithdrawal(code, this.form.controls.email.value, 'Player self-service withdrawal request')
      .subscribe({
        next: (res) => this.withdrawMessage.set(`Withdrawal request submitted (${res.status}). Organizer will review shortly.`),
        error: (err) => this.error.set(err?.error?.detail ?? 'Unable to submit withdrawal request.'),
      });
  }
}
