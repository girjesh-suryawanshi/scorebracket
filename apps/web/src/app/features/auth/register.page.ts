import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosFormFieldComponent } from '../../shared/ui/tos-form-field.component';

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, TosBrandLogoComponent, TosFormFieldComponent],
  template: `
    <div class="min-h-screen flex flex-col bg-[#F5F7FC]">
      <!-- Top bar matching 003-organization-registration.png -->
      <header class="h-16 bg-white border-b border-[#E2E8F0]">
        <div class="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between">
          <a routerLink="/" class="rounded-lg">
            <app-tos-brand-logo theme="light" />
          </a>
          <div class="flex items-center gap-3">
            <a routerLink="/auth/login" class="tos-btn-secondary !min-h-[36px]">Log In</a>
            <a routerLink="/auth/register" class="tos-btn-primary !min-h-[36px]">Create Organization</a>
          </div>
        </div>
      </header>

      <main class="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        <a routerLink="/" class="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#0F172A] mb-5">
          ← Back to Home
        </a>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <!-- Registration Form -->
          <section class="lg:col-span-7 space-y-5">
            <div>
              <h1 class="text-3xl font-extrabold text-[#06182F] tracking-tight">Create Your Organization</h1>
              <p class="text-sm text-[#64748B] mt-1">
                Set up your organization on TournamentOS and start managing badminton tournaments.
              </p>
            </div>

            <form [formGroup]="form" (ngSubmit)="onSubmit()" class="tos-card p-6 space-y-4" novalidate>
              @if (serverError()) {
                <div class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]" role="alert">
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
                  <input id="reg-admin-name" type="text" class="tos-input" formControlName="administratorName" placeholder="Girjesh Suryawanshi" />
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
                  hint="Use at least 8 characters with a number and symbol."
                  [error]="fieldError('password', 'Min 8 characters with a number and symbol.')"
                >
                  <div class="relative">
                    <input
                      id="reg-password"
                      [type]="showPassword() ? 'text' : 'password'"
                      class="tos-input pr-12"
                      formControlName="password"
                      placeholder="••••••••••••"
                    />
                    <button
                      type="button"
                      class="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer"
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
                <input type="checkbox" formControlName="acceptTerms" class="mt-0.5 h-4 w-4 rounded border-[#E2E8F0] accent-[#0755FF]" />
                <span>
                  I agree to the
                  <a routerLink="/legal/terms" class="text-[#0755FF] hover:underline">Terms of Service</a>
                  and
                  <a routerLink="/legal/privacy" class="text-[#0755FF] hover:underline">Privacy Policy</a>
                  of TournamentOS.
                </span>
              </label>

              <button type="submit" class="tos-btn-primary w-full" [disabled]="submitting()">
                {{ submitting() ? 'Creating Organization...' : 'Create Organization →' }}
              </button>

              <p class="text-center text-xs text-[#64748B] pt-2 border-t border-[#E2E8F0]">
                Already have an account?
                <a routerLink="/auth/login" class="font-semibold text-[#0755FF] hover:underline">Log In</a>
              </p>
            </form>
          </section>

          <!-- Right Dark Navy Value Panel -->
          <aside class="lg:col-span-5 rounded-2xl bg-gradient-to-br from-[#06182F] via-[#092447] to-[#0755FF] text-white p-7 space-y-6 shadow-xl">
            <div class="space-y-2">
              <p class="text-xs font-semibold uppercase tracking-wider text-[#00DCE5]">Run Better Tournaments</p>
              <h2 class="text-2xl font-extrabold">Tournament<span class="text-[#00DCE5]">OS</span></h2>
              <p class="text-sm text-slate-200">
                A complete platform to organize, operate, and grow your badminton tournaments.
              </p>
            </div>
            <ul class="space-y-4 text-sm">
              @for (item of highlights; track item.title) {
                <li class="flex items-start gap-3">
                  <span class="h-8 w-8 rounded-lg bg-white/10 text-[#00DCE5] flex items-center justify-center shrink-0">
                    {{ item.icon }}
                  </span>
                  <div>
                    <p class="font-semibold text-white">{{ item.title }}</p>
                    <p class="text-xs text-slate-300 mt-0.5">{{ item.desc }}</p>
                  </div>
                </li>
              }
            </ul>
          </aside>
        </div>
      </main>
    </div>
  `,
})
export class RegisterPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly showPassword = signal(false);
  protected readonly submitting = signal(false);
  protected readonly serverError = signal<string | null>(null);

  protected readonly highlights = [
    { icon: '📅', title: 'Plan & Schedule', desc: 'Create tournaments, manage venues, and allocate court slots.' },
    { icon: '🔀', title: 'Draws & Fixtures', desc: 'Generate automatic seeded draws and publish match fixtures.' },
    { icon: '📡', title: 'Live Scoring', desc: 'Capture authoritative scores in real time.' },
    { icon: '🏆', title: 'Results & Rankings', desc: 'Generate results, standings, and final podiums.' },
    { icon: '🎖️', title: 'Certificates & Reports', desc: 'Issue QR-verified certificates and tournament reports.' },
  ];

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
