import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { MaAuthShellComponent } from '../../shared/layouts/ma-auth-shell.component';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosFormFieldComponent } from '../../shared/ui/tos-form-field.component';
import { TosStatePanelComponent } from '../../shared/ui/tos-state-panel.component';

@Component({
  selector: 'app-forgot-password-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MaAuthShellComponent, TosBrandLogoComponent, TosFormFieldComponent, TosStatePanelComponent],
  template: `
    <app-ma-auth-shell
      headline="Recover Access"
      accentHeadline="Safely."
      description="Request a single-use password reset token to regain secure control of your ScoreBracket organization."
    >
      <div class="w-full max-w-md rounded-2xl bg-white p-7 sm:p-8 shadow-2xl border border-slate-100 space-y-5">
        <div class="text-center">
          <a routerLink="/" class="inline-block"><app-tos-brand-logo theme="light" /></a>
        </div>

        @if (sent()) {
          <app-tos-state-panel
            kind="success"
            title="Reset Instructions Issued"
            description="If an account matches that email, a single-use password reset link has been sent."
          />
          <div class="text-center space-y-2">
            @if (devToken(); as dt) {
              <a routerLink="/auth/reset-password" [queryParams]="{ token: dt }" class="tos-btn-primary w-full justify-center">
                Dev Mode: Reset Password Now →
              </a>
            } @else {
              <a routerLink="/auth/reset-password" class="tos-btn-primary w-full justify-center">Enter Reset Token →</a>
            }
            <a routerLink="/auth/login" class="block text-xs font-semibold text-[#2563EB] hover:underline pt-1">Back to Log in</a>
          </div>
        } @else {
          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4">
            <div class="space-y-1">
              <h2 class="text-xl font-extrabold text-[#14243A]">Forgot Password</h2>
              <p class="text-xs text-[#64748B]">Enter your account email and we will issue a single-use reset link.</p>
            </div>

            @if (error()) {
              <div class="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]" role="alert">
                {{ error() }}
              </div>
            }

            <app-tos-form-field label="Email Address" forId="forgot-email" [required]="true">
              <input id="forgot-email" type="email" class="tos-input" formControlName="email" placeholder="organizer@club.org" />
            </app-tos-form-field>

            <button type="submit" class="tos-btn-primary w-full" [disabled]="submitting()">
              @if (submitting()) {
                <span class="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true"></span>
                <span>Sending...</span>
              } @else {
                <span>Send Reset Instructions</span>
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
export class ForgotPasswordPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);

  protected readonly sent = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly devToken = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  protected onSubmit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    this.devToken.set(null);
    this.auth.forgotPassword(this.form.controls.email.value).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.devToken.set(res.devToken ?? null);
        this.sent.set(true);
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.error.set(err.error?.detail || 'Unable to process request right now.');
      },
    });
  }
}
