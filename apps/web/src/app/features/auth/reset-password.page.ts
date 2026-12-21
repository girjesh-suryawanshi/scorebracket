import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosFormFieldComponent } from '../../shared/ui/tos-form-field.component';
import { TosStatePanelComponent } from '../../shared/ui/tos-state-panel.component';

@Component({
  selector: 'app-reset-password-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, TosBrandLogoComponent, TosFormFieldComponent, TosStatePanelComponent],
  template: `
    <div class="min-h-screen bg-[#F5F7FC] flex items-center justify-center p-4">
      <div class="w-full max-w-md space-y-5">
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
            <a routerLink="/auth/login" class="tos-btn-primary">Log in</a>
          </div>
        } @else {
          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="tos-card p-6 space-y-4">
            <h1 class="text-xl font-bold text-[#06182F]">Reset Password</h1>

            @if (error()) {
              <div class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#B91C1C]" role="alert">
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
              <input id="reset-pass" type="password" class="tos-input" formControlName="newPassword" placeholder="••••••••••••" />
            </app-tos-form-field>

            <button type="submit" class="tos-btn-primary w-full" [disabled]="submitting()">
              {{ submitting() ? 'Updating...' : 'Reset Password' }}
            </button>
          </form>
        }
      </div>
    </div>
  `,
})
export class ResetPasswordPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);

  protected readonly done = signal(false);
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
    if (this.form.invalid) {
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
