import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import {
  CheckInApiService,
  PublicCheckInContextDto,
  RequestOtpResponse,
  VerifySelfCheckInResponse,
} from '../../core/players/check-in.service';
import { MarketingLayoutComponent } from '../../shared/layouts/marketing-layout.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';

@Component({
  selector: 'app-public-qr-checkin-page',
  standalone: true,
  imports: [DatePipe, FormsModule, MarketingLayoutComponent, TosStatusBadgeComponent],
  template: `
    <app-marketing-layout>
      <div class="max-w-xl mx-auto px-4 py-8 space-y-5">
        @if (loading()) {
          <div class="tos-card p-6 text-center text-sm text-[#64748B]">Loading check-in session…</div>
        } @else if (loadError()) {
          <div class="tos-card p-6 border-red-200 bg-red-50/70 space-y-2 text-center">
            <app-tos-status-badge label="UNAVAILABLE" tone="warning" />
            <h1 class="text-lg font-bold text-[#0F172A]">Check-In QR Link Unavailable</h1>
            <p class="text-sm text-[#475569]">{{ loadError() }}</p>
          </div>
        } @else if (ctx(); as c) {
          <section class="relative overflow-hidden rounded-2xl bg-[#06182F] text-white p-6 space-y-2 shadow-lg">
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
            <div class="relative z-10 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-bold uppercase tracking-wider text-[#22E3D1]">{{ c.scopeType }} CHECK-IN</span>
                <app-tos-status-badge [label]="c.accessible ? 'OPEN' : 'CLOSED'" [tone]="c.accessible ? 'live' : 'warning'" />
              </div>
              <h1 class="text-2xl font-extrabold">{{ c.tournamentName }}</h1>
              <p class="text-xs text-slate-200">
                {{ c.sessionTitle }}
                @if (c.venueName) { · 📍 {{ c.venueName }}{{ c.city ? ', ' + c.city : '' }} }
              </p>
              @if (c.categoryName) {
                <p class="text-xs font-semibold text-[#22E3D1]">Category: {{ c.categoryName }}</p>
              }
              @if (c.matchCode) {
                <p class="text-xs font-semibold text-[#22E3D1]">Match {{ c.matchCode }}: {{ c.matchSummary }}</p>
              }
            </div>
          </section>

          @if (!c.accessible) {
            <section class="tos-card p-6 border-amber-200 bg-amber-50/70 space-y-2">
              <h2 class="text-base font-bold text-[#0F172A]">Check-In Currently Closed</h2>
              <p class="text-sm text-[#475569]">{{ c.blockMessage }}</p>
            </section>
          } @else if (confirmed(); as res) {
            <section class="tos-card p-6 border-emerald-200 bg-emerald-50/70 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <h2 class="text-lg font-extrabold text-[#0F172A]">
                  {{ res.alreadyCheckedIn ? 'Already Checked In' : 'Check-In Confirmed!' }}
                </h2>
                <app-tos-status-badge label="VERIFIED" tone="success" />
              </div>
              <p class="text-sm text-[#334155]">{{ res.message }}</p>
              <dl class="divide-y divide-emerald-200/70 bg-white rounded-xl border border-emerald-200 p-4 text-xs">
                <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Participant</dt><dd class="font-bold text-[#0F172A]">{{ res.participantName }}</dd></div>
                <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Registration Code</dt><dd class="font-mono font-bold text-[#0755FF]">{{ res.registrationCode }}</dd></div>
                <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Category</dt><dd class="font-semibold">{{ res.categoryName }}</dd></div>
                @if (res.matchCode) {
                  <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Match</dt><dd class="font-mono font-bold">{{ res.matchCode }}</dd></div>
                }
                <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Checked-In Time</dt><dd class="font-semibold">{{ res.checkedInAt | date:'medium' }}</dd></div>
                <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Verified Via</dt><dd class="font-mono">{{ res.verificationMethod }}</dd></div>
              </dl>
            </section>
          } @else {
            <section class="tos-card p-5 sm:p-6 space-y-4">
              <div>
                <h2 class="text-base font-bold text-[#0F172A]">Verify Your Identity to Check In</h2>
                <p class="text-xs text-[#64748B]">
                  Preventing unauthorized check-ins: confirm your registration details or mobile OTP below.
                </p>
              </div>

              @if (!c.categoryId && c.categories.length > 0) {
                <div>
                  <label for="pchk-cat" class="block text-xs font-semibold text-[#334155] mb-1">Category (Optional Filter)</label>
                  <select id="pchk-cat" [(ngModel)]="selectedCategoryId" class="tos-input">
                    <option value="">All Tournament Categories</option>
                    @for (cat of c.categories; track cat.id) {
                      <option [value]="cat.id">{{ cat.name }} ({{ cat.discipline }})</option>
                    }
                  </select>
                </div>
              }

              <div class="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-3 text-xs font-semibold">
                @if (c.verificationMode !== 'MOBILE_OTP') {
                  <button
                    type="button"
                    class="rounded-lg min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 cursor-pointer"
                    [class]="activeMethod() === 'REG_CODE_CONTACT' ? 'bg-[#0755FF] text-white' : 'bg-[#F1F5F9] text-[#334155]'"
                    (click)="activeMethod.set('REG_CODE_CONTACT')"
                  >
                    Registration ID + Contact
                  </button>
                }
                @if (c.verificationMode !== 'REG_CODE_AND_CONTACT') {
                  <button
                    type="button"
                    class="rounded-lg min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 cursor-pointer"
                    [class]="activeMethod() === 'MOBILE_OTP' ? 'bg-[#0755FF] text-white' : 'bg-[#F1F5F9] text-[#334155]'"
                    (click)="activeMethod.set('MOBILE_OTP')"
                  >
                    Mobile Number OTP
                  </button>
                }
                @if (auth.user()) {
                  <button
                    type="button"
                    class="rounded-lg min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 cursor-pointer"
                    [class]="activeMethod() === 'AUTHENTICATED_ACCOUNT' ? 'bg-[#0755FF] text-white' : 'bg-[#F1F5F9] text-[#334155]'"
                    (click)="activeMethod.set('AUTHENTICATED_ACCOUNT')"
                  >
                    Signed-In Account
                  </button>
                }
              </div>

              @if (errorMsg()) {
                <p class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{{ errorMsg() }}</p>
              }

              @switch (activeMethod()) {
                @case ('REG_CODE_CONTACT') {
                  <div class="space-y-3 text-xs">
                    <div>
                      <label for="pchk-code" class="block font-semibold text-[#334155] mb-1">Registration Code *</label>
                      <input id="pchk-code" type="text" [(ngModel)]="registrationCode" placeholder="REG-A1B2C3D4" class="tos-input font-mono uppercase" />
                    </div>
                    <div>
                      <label for="pchk-contact" class="block font-semibold text-[#334155] mb-1">Registered Mobile Number or Email *</label>
                      <input id="pchk-contact" type="text" [(ngModel)]="contact" placeholder="e.g. 9876543210 or player@example.com" class="tos-input" />
                    </div>
                    <button type="button" class="tos-btn-primary w-full justify-center py-2.5 cursor-pointer" [disabled]="submitting()" (click)="submitCodeCheckIn()">
                      {{ submitting() ? 'Verifying...' : 'Verify & Mark Check-In ✓' }}
                    </button>
                  </div>
                }

                @case ('MOBILE_OTP') {
                  <div class="space-y-3 text-xs">
                    <div>
                      <label for="pchk-phone" class="block font-semibold text-[#334155] mb-1">Registered Mobile Number *</label>
                      <div class="flex gap-2">
                        <input id="pchk-phone" type="tel" [(ngModel)]="otpPhone" placeholder="+91 9876543210" class="tos-input flex-1" />
                        <button type="button" class="tos-btn-secondary px-3 cursor-pointer" [disabled]="submitting()" (click)="requestOtp()">
                          Send OTP
                        </button>
                      </div>
                    </div>

                    @if (otpChallenge(); as ch) {
                      <div class="rounded-lg border border-blue-200 bg-blue-50 p-3 space-y-1 text-[#1E3A8A]">
                        <p class="font-semibold">OTP dispatched for {{ ch.maskedPhone }}.</p>
                        @if (ch.sandboxOtpPreview) {
                          <p class="font-mono text-xs">Sandbox Dev OTP: <strong>{{ ch.sandboxOtpPreview }}</strong></p>
                        }
                      </div>
                      <div>
                        <label for="pchk-otp" class="block font-semibold text-[#334155] mb-1">Enter 6-Digit OTP *</label>
                        <input id="pchk-otp" type="text" maxlength="6" [(ngModel)]="otpCode" placeholder="123456" class="tos-input font-mono text-center tracking-widest" />
                      </div>
                      <button type="button" class="tos-btn-primary w-full justify-center py-2.5 cursor-pointer" [disabled]="submitting()" (click)="submitOtpCheckIn()">
                        {{ submitting() ? 'Verifying...' : 'Verify OTP & Check In ✓' }}
                      </button>
                    }
                  </div>
                }

                @case ('AUTHENTICATED_ACCOUNT') {
                  <div class="space-y-3 text-xs">
                    <p class="text-[#334155]">
                      Signed in as <strong>{{ auth.user()?.email }}</strong>. Verify your approved entry automatically.
                    </p>
                    <button type="button" class="tos-btn-primary w-full justify-center py-2.5 cursor-pointer" [disabled]="submitting()" (click)="submitAccountCheckIn()">
                      {{ submitting() ? 'Verifying...' : 'Check In With My Account ✓' }}
                    </button>
                  </div>
                }
              }
            </section>
          }
        }
      </div>
    </app-marketing-layout>
  `,
})
export class PublicQrCheckInPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly checkInApi = inject(CheckInApiService);
  private readonly route = inject(ActivatedRoute);

  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly ctx = signal<PublicCheckInContextDto | null>(null);
  protected readonly activeMethod = signal<'REG_CODE_CONTACT' | 'MOBILE_OTP' | 'AUTHENTICATED_ACCOUNT'>('REG_CODE_CONTACT');
  protected readonly submitting = signal(false);
  protected readonly errorMsg = signal('');
  protected readonly otpChallenge = signal<RequestOtpResponse | null>(null);
  protected readonly confirmed = signal<VerifySelfCheckInResponse | null>(null);

  protected selectedCategoryId = '';
  protected registrationCode = '';
  protected contact = '';
  protected otpPhone = '';
  protected otpCode = '';

  private token = '';

  ngOnInit(): void {
    this.token = this.route.snapshot.paramMap.get('token') ?? '';
    this.checkInApi.getPublicSession(this.token).subscribe({
      next: (res) => {
        this.ctx.set(res);
        this.loading.set(false);
        if (res.verificationMode === 'MOBILE_OTP') {
          this.activeMethod.set('MOBILE_OTP');
        }
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(err?.error?.detail ?? 'This QR check-in link could not be verified.');
      },
    });
  }

  protected submitCodeCheckIn(): void {
    this.errorMsg.set('');
    this.submitting.set(true);
    this.checkInApi
      .verifyPublicCheckIn(this.token, {
        method: 'REG_CODE_CONTACT',
        categoryId: this.selectedCategoryId || null,
        registrationCode: this.registrationCode.trim(),
        contact: this.contact.trim(),
      })
      .subscribe({
        next: (res) => {
          this.submitting.set(false);
          this.confirmed.set(res);
        },
        error: (err) => {
          this.submitting.set(false);
          this.errorMsg.set(err?.error?.detail ?? 'Verification failed. Check your code and mobile/email.');
        },
      });
  }

  protected requestOtp(): void {
    this.errorMsg.set('');
    this.submitting.set(true);
    this.checkInApi
      .requestPublicOtp(this.token, {
        phone: this.otpPhone.trim(),
        categoryId: this.selectedCategoryId || null,
      })
      .subscribe({
        next: (res) => {
          this.submitting.set(false);
          this.otpChallenge.set(res);
        },
        error: (err) => {
          this.submitting.set(false);
          this.errorMsg.set(err?.error?.detail ?? 'Could not match mobile number to an approved registration.');
        },
      });
  }

  protected submitOtpCheckIn(): void {
    const ch = this.otpChallenge();
    if (!ch) return;
    this.errorMsg.set('');
    this.submitting.set(true);
    this.checkInApi
      .verifyPublicCheckIn(this.token, {
        method: 'MOBILE_OTP',
        categoryId: this.selectedCategoryId || null,
        challengeId: ch.challengeId,
        otp: this.otpCode.trim(),
      })
      .subscribe({
        next: (res) => {
          this.submitting.set(false);
          this.confirmed.set(res);
        },
        error: (err) => {
          this.submitting.set(false);
          this.errorMsg.set(err?.error?.detail ?? 'OTP verification failed.');
        },
      });
  }

  protected submitAccountCheckIn(): void {
    this.errorMsg.set('');
    this.submitting.set(true);
    this.checkInApi
      .verifyPublicCheckIn(this.token, {
        method: 'AUTHENTICATED_ACCOUNT',
        categoryId: this.selectedCategoryId || null,
      })
      .subscribe({
        next: (res) => {
          this.submitting.set(false);
          this.confirmed.set(res);
        },
        error: (err) => {
          this.submitting.set(false);
          this.errorMsg.set(err?.error?.detail ?? 'Account check-in failed.');
        },
      });
  }
}
