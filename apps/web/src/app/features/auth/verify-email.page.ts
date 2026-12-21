import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosFormFieldComponent } from '../../shared/ui/tos-form-field.component';
import { TosStatePanelComponent } from '../../shared/ui/tos-state-panel.component';

@Component({
  selector: 'app-verify-email-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, TosBrandLogoComponent, TosFormFieldComponent, TosStatePanelComponent],
  template: `
    <div class="min-h-screen bg-[#F5F7FC] flex items-center justify-center p-4">
      <div class="w-full max-w-md space-y-5">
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
            <a routerLink="/app/dashboard" class="tos-btn-primary">Go to Dashboard</a>
          </div>
        } @else {
          <form [formGroup]="form" (ngSubmit)="onVerify()" class="tos-card p-6 space-y-4">
            <h1 class="text-xl font-bold text-[#06182F]">Verify Your Email</h1>
            <p class="text-xs text-[#64748B]">Paste your single-use verification token to activate full access.</p>

            @if (error()) {
              <div class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#B91C1C]" role="alert">
                {{ error() }}
              </div>
            }

            <app-tos-form-field label="Verification Token" forId="verify-token" [required]="true">
              <input id="verify-token" type="text" class="tos-input" formControlName="token" placeholder="Paste verification token" />
            </app-tos-form-field>

            <button type="submit" class="tos-btn-primary w-full" [disabled]="submitting()">
              {{ submitting() ? 'Verifying...' : 'Verify Email' }}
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
    if (this.form.invalid) {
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
