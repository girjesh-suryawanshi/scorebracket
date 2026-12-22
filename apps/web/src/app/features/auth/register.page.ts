import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { MaAuthShellComponent } from '../../shared/layouts/ma-auth-shell.component';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosFormFieldComponent } from '../../shared/ui/tos-form-field.component';

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MaAuthShellComponent, TosBrandLogoComponent, TosFormFieldComponent],
  template: `
    <app-ma-auth-shell
      headline="Launch Your Badminton"
      accentHeadline="Organization Free."
      description="Set up your organization workspace in seconds — guided tournament creation, QR check-in, auto draws, and live scoring included."
    >
      <section class="w-full max-w-xl rounded-2xl bg-white p-7 sm:p-8 shadow-2xl border border-slate-100 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <a routerLink="/" class="inline-block">
            <app-tos-brand-logo theme="light" />
          </a>
          <a routerLink="/auth/login" class="tos-btn-secondary !min-h-[34px] !py-1 !text-xs">Already registered? Log In</a>
        </div>

        <div>
          <h2 class="text-2xl font-extrabold text-[#14243A] tracking-tight">Create Your Organization</h2>
          <p class="text-xs text-[#64748B] mt-1">
            Configure your MatchArena organization account and start managing badminton tournaments.
          </p>
        </div>

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4" novalidate>
          @if (serverError()) {
            <div class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#DC2626]" role="alert">
              {{ serverError() }}
            </div>
          }

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <app-tos-form-field
              label="Organization Name"
              forId="reg-org-name"
              [required]="true"
              [error]="fieldError('organizationName', 'Organization name is required.')"
            >
              <input id="reg-org-name" type="text" class="tos-input" formControlName="organizationName" placeholder="Pune Badminton Association" />
            </app-tos-form-field>

            <app-tos-form-field
              label="Administrator Name"
              forId="reg-admin-name"
              [required]="true"
              [error]="fieldError('administratorName', 'Administrator name is required.')"
            >
              <input id="reg-admin-name" type="text" class="tos-input" formControlName="administratorName" placeholder="Vikram Deshmukh" />
            </app-tos-form-field>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <app-tos-form-field
              label="Work Email"
              forId="reg-email"
              [required]="true"
              [error]="fieldError('email', 'Enter a valid work email address.')"
            >
              <input id="reg-email" type="email" class="tos-input" formControlName="email" placeholder="contact@club.org" />
            </app-tos-form-field>

            <app-tos-form-field
              label="Password"
              forId="reg-password"
              [required]="true"
              hint="Min 8 characters with a number and symbol."
              [error]="fieldError('password', 'Min 8 characters with a number and symbol.')"
            >
              <div class="relative">
                <input
                  id="reg-password"
                  [type]="showPassword() ? 'text' : 'password'"
                  class="tos-input pr-14"
                  formControlName="password"
                  placeholder="••••••••••••"
                />
                <button
                  type="button"
                  class="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#64748B] hover:text-[#172033] cursor-pointer"
                  [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                  (click)="showPassword.set(!showPassword())"
                >
                  {{ showPassword() ? 'Hide' : 'Show' }}
                </button>
              </div>
            </app-tos-form-field>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <app-tos-form-field label="Country" forId="reg-country" [required]="true">
              <select id="reg-country" class="tos-input" formControlName="country">
                <option value="India">India</option>
                <option value="Singapore">Singapore</option>
                <option value="Malaysia">Malaysia</option>
                <option value="United Kingdom">United Kingdom</option>
                <option value="United States">United States</option>
              </select>
            </app-tos-form-field>

            <app-tos-form-field
              label="Phone Number"
              forId="reg-phone"
              [required]="true"
              [error]="fieldError('phone', 'Phone number is required.')"
            >
              <input id="reg-phone" type="tel" class="tos-input" formControlName="phone" placeholder="+91 98765 43210" />
            </app-tos-form-field>
          </div>

          <label class="flex items-start gap-2.5 text-xs text-[#64748B] pt-1 cursor-pointer">
            <input type="checkbox" formControlName="acceptTerms" class="mt-0.5 h-4 w-4 rounded border-[#E2E8F0] accent-[#2563EB]" />
            <span>
              I agree to the
              <a routerLink="/legal/terms" class="text-[#2563EB] hover:underline">Terms of Service</a>
              and
              <a routerLink="/legal/privacy" class="text-[#2563EB] hover:underline">Privacy Policy</a>
              of MatchArena.
            </span>
          </label>

          <button type="submit" class="tos-btn-primary w-full" [disabled]="submitting()">
            @if (submitting()) {
              <span class="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true"></span>
              <span>Creating Organization...</span>
            } @else {
              <span>Create Organization →</span>
            }
          </button>
        </form>
      </section>
    </app-ma-auth-shell>
  `,
})
export class RegisterPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly showPassword = signal(false);
  protected readonly submitting = signal(false);
  protected readonly serverError = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    organizationName: ['', [Validators.required, Validators.maxLength(160)]],
    administratorName: ['', [Validators.required, Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(180)]],
    password: ['', [Validators.required, Validators.pattern(/^(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}$/)]],
    country: ['India', [Validators.required]],
    phone: ['', [Validators.required, Validators.maxLength(32)]],
    acceptTerms: [false, [Validators.requiredTrue]],
  });

  protected fieldError(name: keyof typeof this.form.controls, msg: string): string | null {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty) ? msg : null;
  }

  protected onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      if (!this.form.controls.acceptTerms.value) {
        this.serverError.set('Please accept the Terms of Service and Privacy Policy.');
      }
      return;
    }
    if (this.submitting()) return;
    this.submitting.set(true);
    this.serverError.set(null);

    this.auth.registerOrganization(this.form.getRawValue()).subscribe({
      next: () => {
        this.submitting.set(false);
        void this.router.navigateByUrl('/auth/onboarding');
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.serverError.set(err.error?.detail || 'Registration failed. Please check your details.');
      },
    });
  }
}
