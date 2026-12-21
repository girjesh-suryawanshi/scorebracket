import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosFormFieldComponent } from '../../shared/ui/tos-form-field.component';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, TosBrandLogoComponent, TosFormFieldComponent],
  template: `
    <div class="min-h-screen relative overflow-hidden bg-gradient-to-br from-[#041122] via-[#06182F] to-[#0A2B5E] flex items-center justify-center p-4 sm:p-8">
      <div class="absolute inset-0 opacity-20 pointer-events-none bg-[radial-gradient(circle_at_25%_75%,#00DCE5_0%,transparent_45%)]"></div>

      <div class="relative w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <!-- Left narrative matching 027-login-page.png -->
        <div class="hidden lg:block lg:col-span-5 text-white space-y-6">
          <div class="h-1 w-10 rounded-full bg-[#00DCE5]"></div>
          <h1 class="text-4xl font-extrabold leading-tight">
            Manage Badminton Tournaments <span class="text-[#00DCE5]">Effortlessly</span>
          </h1>
          <ul class="space-y-4 text-sm text-slate-200">
            <li class="flex items-center gap-3">
              <span class="h-8 w-8 rounded-lg bg-white/10 text-[#00DCE5] flex items-center justify-center">🏆</span>
              <span>Create &amp; Organize Events</span>
            </li>
            <li class="flex items-center gap-3">
              <span class="h-8 w-8 rounded-lg bg-white/10 text-[#00DCE5] flex items-center justify-center">🔀</span>
              <span>Automate Draws &amp; Scheduling</span>
            </li>
            <li class="flex items-center gap-3">
              <span class="h-8 w-8 rounded-lg bg-white/10 text-[#00DCE5] flex items-center justify-center">📊</span>
              <span>Live Scoring &amp; Results</span>
            </li>
          </ul>
        </div>

        <!-- Center/Right Login Card -->
        <section class="lg:col-span-7 flex justify-center">
          <div class="w-full max-w-md rounded-2xl bg-white p-7 sm:p-8 shadow-2xl space-y-6">
            <div class="text-center space-y-2">
              <a routerLink="/" class="inline-block">
                <app-tos-brand-logo theme="light" />
              </a>
              <h2 class="text-2xl font-extrabold text-[#06182F] pt-2">Welcome back</h2>
              <p class="text-xs text-[#64748B]">Log in to manage your tournaments, players, and results.</p>
            </div>

            <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4" novalidate>
              @if (serverError()) {
                <div class="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]" role="alert">
                  {{ serverError() }}
                </div>
              }

              <app-tos-form-field
                label="Email address"
                forId="login-email"
                [required]="true"
                [error]="fieldError('email', 'Please enter a valid email address.')"
              >
                <input id="login-email" type="email" class="tos-input" formControlName="email" placeholder="Enter your email" />
              </app-tos-form-field>

              <app-tos-form-field
                label="Password"
                forId="login-password"
                [required]="true"
                [error]="fieldError('password', 'Password is required.')"
              >
                <div class="relative">
                  <input
                    id="login-password"
                    [type]="showPassword() ? 'text' : 'password'"
                    class="tos-input pr-12"
                    formControlName="password"
                    placeholder="Enter your password"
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

              <div class="flex items-center justify-between text-xs">
                <label class="inline-flex items-center gap-2 text-[#0F172A] cursor-pointer">
                  <input type="checkbox" formControlName="rememberMe" class="h-4 w-4 rounded border-[#E2E8F0] accent-[#0755FF]" />
                  <span>Remember me</span>
                </label>
                <a routerLink="/auth/forgot-password" class="font-semibold text-[#0755FF] hover:underline">
                  Forgot password?
                </a>
              </div>

              <button type="submit" class="tos-btn-primary w-full" [disabled]="submitting()">
                {{ submitting() ? 'Logging in...' : 'Log in' }}
              </button>
            </form>

            <p class="text-center text-xs text-[#64748B] pt-2 border-t border-[#E2E8F0]">
              Don't have an account?
              <a routerLink="/auth/register" class="font-semibold text-[#0755FF] hover:underline">Sign up</a>
            </p>
          </div>
        </section>
      </div>
    </div>
  `,
})
export class LoginPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly showPassword = signal(false);
  protected readonly submitting = signal(false);
  protected readonly serverError = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
    rememberMe: [true],
  });

  protected fieldError(name: keyof typeof this.form.controls, msg: string): string | null {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty) ? msg : null;
  }

  protected onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.serverError.set(null);

    this.auth.login(this.form.getRawValue()).subscribe({
      next: (me) => {
        this.submitting.set(false);
        const redirect = this.route.snapshot.queryParamMap.get('redirect');
        if (redirect) {
          void this.router.navigateByUrl(redirect);
          return;
        }
        const target =
          me.platformAdmin && !me.activeOrganization
            ? '/admin'
            : me.activeOrganization && !me.activeOrganization.onboardingCompletedAt
              ? '/auth/onboarding'
              : '/app/dashboard';
        void this.router.navigateByUrl(target);
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.serverError.set(
          err.status === 429
            ? 'Too many login attempts. Please wait and try again.'
            : err.error?.detail || 'Invalid email or password.',
        );
      },
    });
  }
}
