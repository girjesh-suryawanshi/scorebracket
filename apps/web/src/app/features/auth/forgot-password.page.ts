import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosFormFieldComponent } from '../../shared/ui/tos-form-field.component';
import { TosStatePanelComponent } from '../../shared/ui/tos-state-panel.component';

@Component({
  selector: 'app-forgot-password-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, TosBrandLogoComponent, TosFormFieldComponent, TosStatePanelComponent],
  template: `
    <div class="min-h-screen bg-[#F5F7FC] flex items-center justify-center p-4">
      <div class="w-full max-w-md space-y-5">
        <div class="text-center">
          <a routerLink="/" class="inline-block"><app-tos-brand-logo theme="light" /></a>
        </div>

        @if (sent()) {
          <app-tos-state-panel
            kind="success"
            title="Reset Instructions Issued"
            description="If an account matches that email, a single-use password reset link has been sent."
          />
          <div class="text-center">
            <a routerLink="/auth/reset-password" class="tos-btn-primary">Enter Reset Token</a>
          </div>
        } @else {
          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="tos-card p-6 space-y-4">
            <h1 class="text-xl font-bold text-[#06182F]">Forgot Password</h1>
            <p class="text-xs text-[#64748B]">Enter your account email and we will issue a single-use reset link.</p>

            @if (error()) {
              <div class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#B91C1C]" role="alert">
                {{ error() }}
              </div>
            }

            <app-tos-form-field label="Email Address" forId="forgot-email" [required]="true">
              <input id="forgot-email" type="email" class="tos-input" formControlName="email" placeholder="organizer@club.org" />
            </app-tos-form-field>

            <button type="submit" class="tos-btn-primary w-full" [disabled]="submitting()">
              {{ submitting() ? 'Sending...' : 'Send Reset Instructions' }}
            </button>

            <div class="text-center text-xs text-[#64748B]">
              <a routerLink="/auth/login" class="text-[#0755FF] hover:underline">Back to Log in</a>
            </div>
          </form>
        }
      </div>
    </div>
  `,
})
export class ForgotPasswordPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);

  protected readonly sent = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  protected onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    this.auth.forgotPassword(this.form.controls.email.value).subscribe({
      next: () => {
        this.submitting.set(false);
        this.sent.set(true);
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.error.set(err.error?.detail || 'Unable to process request right now.');
      },
    });
  }
}
