import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { MaAuthShellComponent } from '../../shared/layouts/ma-auth-shell.component';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosFormFieldComponent } from '../../shared/ui/tos-form-field.component';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MaAuthShellComponent, TosBrandLogoComponent, TosFormFieldComponent],
  template: `
    <app-ma-auth-shell
      headline="Manage Badminton Tournaments"
      accentHeadline="Effortlessly."
      description="Sign in to your MatchArena workspace to monitor registrations, draws, courts, live scoring, and certificates."
    >
      <section class="w-full max-w-md rounded-2xl bg-white p-7 sm:p-8 shadow-2xl border border-slate-100 space-y-6">
        <div class="text-center space-y-2">
          <a routerLink="/" class="inline-block">
            <app-tos-brand-logo theme="light" />
          </a>
          <h2 class="text-2xl font-extrabold text-[#14243A] pt-1">Welcome back</h2>
          <p class="text-xs text-[#64748B]">Log in to manage your tournaments, players, and results.</p>
        </div>

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4" novalidate>
          @if (serverError()) {
            <div class="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#DC2626]" role="alert">
              {{ serverError() }}
            </div>
          }

          <app-tos-form-field
            label="Email address"
            forId="login-email"
            [required]="true"
            [error]="fieldError('email', 'Please enter a valid email address.')"
          >
            <input id="login-email" type="email" class="tos-input" formControlName="email" placeholder="Enter your email" autocomplete="email" />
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
                class="tos-input pr-14"
                formControlName="password"
                placeholder="Enter your password"
                autocomplete="current-password"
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

          <div class="flex items-center justify-between text-xs">
            <label class="inline-flex items-center gap-2 text-[#172033] cursor-pointer">
              <input type="checkbox" formControlName="rememberMe" class="h-4 w-4 rounded border-[#E2E8F0] accent-[#2563EB]" />
              <span>Remember me</span>
            </label>
            <a routerLink="/auth/forgot-password" class="font-semibold text-[#2563EB] hover:underline">
              Forgot password?
            </a>
          </div>

          <button type="submit" class="tos-btn-primary w-full" [disabled]="submitting()">
            @if (submitting()) {
              <span class="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true"></span>
              <span>Logging in...</span>
            } @else {
              <span>Log in →</span>
            }
          </button>
        </form>

        <p class="text-center text-xs text-[#64748B] pt-3 border-t border-[#E2E8F0]">
          New organization?
          <a routerLink="/auth/register" class="font-semibold text-[#2563EB] hover:underline">Create Organization Free</a>
        </p>
      </section>
    </app-ma-auth-shell>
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
    if (this.submitting()) return;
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
