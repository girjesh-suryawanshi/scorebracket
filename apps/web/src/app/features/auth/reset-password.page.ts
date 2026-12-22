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
  selector: 'app-reset-password-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MaAuthShellComponent, TosBrandLogoComponent, TosFormFieldComponent, TosStatePanelComponent],
  template: `
    <app-ma-auth-shell
      headline="Set a Fresh"
      accentHeadline="Password."
      description="All active organization sessions are automatically rotated after resetting your password."
    >
      <div class="w-full max-w-md rounded-2xl bg-white p-7 sm:p-8 shadow-2xl border border-slate-100 space-y-5">
        <div class="text-center">
          <a routerLink="/" class="inline-block"><app-tos-brand-logo theme="light" /></a>
        </div>

        @if (done()) {
          <app-tos-state-panel
            kind="success"
            title="Password Reset Complete"
            description="All previous sessions have been revoked. Log in with your new password."
          />
          <div class="text-center">
            <a routerLink="/auth/login" class="tos-btn-primary w-full justify-center">Log in →</a>
          </div>
        } @else {
          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4">
            <h2 class="text-xl font-extrabold text-[#14243A]">Reset Password</h2>

            @if (error()) {
              <div class="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]" role="alert">
                {{ error() }}
              </div>
            }

            <app-tos-form-field label="Reset Token" forId="reset-token" [required]="true">
              <input id="reset-token" type="text" class="tos-input" formControlName="token" placeholder="Paste single-use token" />
            </app-tos-form-field>

            <app-tos-form-field
              label="New Password"
              forId="reset-pass"
              [required]="true"
              hint="At least 8 characters with a number and symbol."
            >
              <div class="relative">
                <input
                  id="reset-pass"
                  [type]="showPassword() ? 'text' : 'password'"
                  class="tos-input pr-14"
                  formControlName="newPassword"
                  placeholder="••••••••••••"
                />
                <button
                  type="button"
                  class="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#64748B] hover:text-[#172033] cursor-pointer"
                  (click)="showPassword.set(!showPassword())"
                >
                  {{ showPassword() ? 'Hide' : 'Show' }}
                </button>
              </div>
            </app-tos-form-field>

            <button type="submit" class="tos-btn-primary w-full" [disabled]="submitting()">
              @if (submitting()) {
                <span class="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true"></span>
                <span>Updating...</span>
              } @else {
                <span>Reset Password</span>
              }
            </button>
          </form>
        }
      </div>
    </app-ma-auth-shell>
  `,
})
export class ResetPasswordPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);

  protected readonly done = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    token: ['', [Validators.required]],
    newPassword: ['', [Validators.required, Validators.pattern(/^(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}$/)]],
  });

  ngOnInit(): void {
    const token = this.route.snapshot.queryParamMap.get('token');
    if (token) {
      this.form.controls.token.setValue(token);
    }
  }

  protected onSubmit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    this.auth.resetPassword(this.form.controls.token.value, this.form.controls.newPassword.value).subscribe({
      next: () => {
        this.submitting.set(false);
        this.done.set(true);
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.error.set(err.error?.detail || 'Invalid or expired password reset token.');
      },
    });
  }
}
