import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { MaAuthShellComponent } from '../../shared/layouts/ma-auth-shell.component';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosFormFieldComponent } from '../../shared/ui/tos-form-field.component';
import { TosStatePanelComponent } from '../../shared/ui/tos-state-panel.component';

@Component({
  selector: 'app-verify-email-page',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule, RouterLink, MaAuthShellComponent, TosBrandLogoComponent, TosFormFieldComponent, TosStatePanelComponent],
  template: `
    <app-ma-auth-shell
      headline="Secure Account"
      accentHeadline="Verification."
      description="Confirm your administrator email or OTP verification token to enable invitations, billing receipts, and tournament notices."
    >
      <div class="w-full max-w-md rounded-2xl bg-white p-7 sm:p-8 shadow-2xl border border-slate-100 space-y-5">
        <div class="text-center">
          <a routerLink="/" class="inline-block"><app-tos-brand-logo theme="light" /></a>
        </div>

        @if (verified()) {
          <app-tos-state-panel
            kind="success"
            title="Email Verified"
            description="Your administrator email has been verified. You can continue to your organization workspace."
          />
          <div class="text-center">
            <a routerLink="/app/dashboard" class="tos-btn-primary w-full justify-center">Go to Dashboard →</a>
          </div>
        } @else {
          <form [formGroup]="form" (ngSubmit)="onVerify()" class="space-y-4">
            <div class="space-y-1">
              <h2 class="text-xl font-extrabold text-[#14243A]">Verify Your Email / OTP</h2>
              <p class="text-xs text-[#64748B]">Click the verification link sent to your inbox, or paste the verification token below.</p>
            </div>

            @if (error()) {
              <div class="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]" role="alert">
                {{ error() }}
              </div>
            }

            @if (resendSuccess()) {
              <div class="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-900 space-y-2">
                <p>{{ resendSuccess() }}</p>
                @if (devToken(); as dt) {
                  <button
                    type="button"
                    class="rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 text-[11px] font-bold cursor-pointer"
                    (click)="verifyWithDevToken(dt)"
                  >
                    Dev Mode: Auto-Fill &amp; Verify Now ✓
                  </button>
                }
              </div>
            }

            <app-tos-form-field label="Verification Token" forId="verify-token" [required]="true">
              <input id="verify-token" type="text" class="tos-input" formControlName="token" placeholder="Paste verification token" />
            </app-tos-form-field>

            <button type="submit" class="tos-btn-primary w-full" [disabled]="submitting()">
              @if (submitting()) {
                <span class="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true"></span>
                <span>Verifying...</span>
              } @else {
                <span>Verify Email</span>
              }
            </button>

            <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5">
              <p class="text-xs font-bold text-[#14243A]">Didn&apos;t receive the verification email?</p>
              <div class="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  class="tos-input !min-h-[38px] text-xs flex-1"
                  [(ngModel)]="resendEmail"
                  [ngModelOptions]="{ standalone: true }"
                  placeholder="Enter your work email"
                  aria-label="Work email for verification resend"
                />
                <button
                  type="button"
                  class="tos-btn-secondary !min-h-[38px] text-xs whitespace-nowrap cursor-pointer"
                  [disabled]="resending() || !resendEmail.trim()"
                  (click)="onResend()"
                >
                  {{ resending() ? 'Sending...' : 'Resend Email' }}
                </button>
              </div>
            </div>

            <div class="text-center text-xs text-[#64748B] pt-2 border-t border-[#E2E8F0]">
              <a routerLink="/auth/login" class="font-semibold text-[#2563EB] hover:underline">Back to Log in</a>
            </div>
          </form>
        }
      </div>
    </app-ma-auth-shell>
  `,
})
export class VerifyEmailPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);

  protected readonly verified = signal(false);
  protected readonly submitting = signal(false);
  protected readonly resending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly resendSuccess = signal<string | null>(null);
  protected readonly devToken = signal<string | null>(null);
  protected resendEmail = '';

  protected readonly form = this.fb.nonNullable.group({
    token: ['', [Validators.required]],
  });

  ngOnInit(): void {
    const userEmail = this.auth.user()?.email;
    if (userEmail) {
      this.resendEmail = userEmail;
    }
    const token = this.route.snapshot.queryParamMap.get('token');
    if (token) {
      this.form.controls.token.setValue(token);
      this.onVerify();
    }
  }

  protected onResend(): void {
    const email = this.resendEmail.trim();
    if (!email || this.resending()) {
      return;
    }
    this.resending.set(true);
    this.error.set(null);
    this.resendSuccess.set(null);
    this.devToken.set(null);
    this.auth.resendVerification(email).subscribe({
      next: (res) => {
        this.resending.set(false);
        this.resendSuccess.set(
          `Verification link issued for ${email}. Check your Inbox or Spam folder.`,
        );
        if (res.devToken) {
          this.devToken.set(res.devToken);
        }
      },
      error: (err: HttpErrorResponse) => {
        this.resending.set(false);
        this.error.set(err.error?.detail || 'Unable to resend verification email right now.');
      },
    });
  }

  protected verifyWithDevToken(token: string): void {
    this.form.controls.token.setValue(token);
    this.onVerify();
  }

  protected onVerify(): void {
    if (this.form.invalid || this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    this.auth.verifyEmail(this.form.controls.token.value).subscribe({
      next: () => {
        this.submitting.set(false);
        this.verified.set(true);
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.error.set(err.error?.detail || 'Invalid or expired verification token.');
      },
    });
  }
}
