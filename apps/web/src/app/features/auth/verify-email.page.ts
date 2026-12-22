import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { MaAuthShellComponent } from '../../shared/layouts/ma-auth-shell.component';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosFormFieldComponent } from '../../shared/ui/tos-form-field.component';
import { TosStatePanelComponent } from '../../shared/ui/tos-state-panel.component';

@Component({
  selector: 'app-verify-email-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MaAuthShellComponent, TosBrandLogoComponent, TosFormFieldComponent, TosStatePanelComponent],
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
              <p class="text-xs text-[#64748B]">Paste your single-use verification token to activate full access.</p>
            </div>

            @if (error()) {
              <div class="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]" role="alert">
                {{ error() }}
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
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    token: ['', [Validators.required]],
  });

  ngOnInit(): void {
    const token = this.route.snapshot.queryParamMap.get('token');
    if (token) {
      this.form.controls.token.setValue(token);
      this.onVerify();
    }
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
