import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { SeoService } from '../../core/seo/seo.service';
import { MaAmbientCanvasComponent } from '../../shared/ui/ma-ambient-canvas.component';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MaAmbientCanvasComponent, TosBrandLogoComponent],
  template: `
    <div class="relative min-h-screen w-full overflow-hidden bg-gradient-to-b from-[#06152B] via-[#092145] to-[#061936] text-white flex flex-col justify-between">
      <!-- Stadium Floodlights & Animated Sports Backdrop -->
      <app-ma-ambient-canvas variant="dark" [opacity]="0.35" />

      <!-- Glowing Top Floodlight Halos -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -top-24 -left-20 h-96 w-96 rounded-full bg-[#38BDF8]/22 blur-[110px]"
      ></div>
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -top-16 -right-16 h-96 w-96 rounded-full bg-[#14B8A6]/18 blur-[110px]"
      ></div>

      <!-- Top-right Translucent Floating Racket Outline + Bottom Glossy Court & Shuttlecock/Racket Art -->
      <svg
        viewBox="0 0 1200 900"
        preserveAspectRatio="xMidYMid slice"
        class="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="login-court-gloss" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0C3559" stop-opacity="0" />
            <stop offset="50%" stop-color="#0D4873" stop-opacity="0.35" />
            <stop offset="100%" stop-color="#06213F" stop-opacity="0.88" />
          </linearGradient>
        </defs>

        <!-- Upper-right decorative badminton racket -->
        <g transform="translate(880 -30) rotate(24)" opacity="0.28">
          <ellipse cx="110" cy="110" rx="84" ry="104" fill="rgba(56,189,248,0.06)" stroke="#7DD3FC" stroke-width="3.5" />
          <line x1="65" y1="22" x2="65" y2="198" stroke="#BAE6FD" stroke-width="1" />
          <line x1="90" y1="12" x2="90" y2="208" stroke="#BAE6FD" stroke-width="1" />
          <line x1="115" y1="10" x2="115" y2="210" stroke="#BAE6FD" stroke-width="1" />
          <line x1="140" y1="16" x2="140" y2="204" stroke="#BAE6FD" stroke-width="1" />
          <line x1="34" y1="75" x2="186" y2="75" stroke="#BAE6FD" stroke-width="1" />
          <line x1="28" y1="110" x2="192" y2="110" stroke="#BAE6FD" stroke-width="1" />
          <line x1="34" y1="145" x2="186" y2="145" stroke="#BAE6FD" stroke-width="1" />
          <line x1="110" y1="214" x2="110" y2="320" stroke="#7DD3FC" stroke-width="6" />
        </g>

        <!-- Glossy Blue Stadium Court Floor Reflection -->
        <rect x="0" y="610" width="1200" height="290" fill="url(#login-court-gloss)" />
        <line x1="0" y1="715" x2="1200" y2="715" stroke="rgba(186,230,253,0.22)" stroke-width="2" />
        <line x1="160" y1="900" x2="420" y2="635" stroke="rgba(186,230,253,0.16)" stroke-width="2" />
        <line x1="1040" y1="900" x2="780" y2="635" stroke="rgba(186,230,253,0.16)" stroke-width="2" />

        <!-- Left Court Resting Shuttlecock (tucked left of card) -->
        <g transform="translate(150 610) rotate(-18)" opacity="0.55">
          <polygon points="18,6 76,22 66,64 6,42" fill="#F1F5F9" stroke="#94A3B8" stroke-width="1.5" />
          <line x1="16" y1="16" x2="70" y2="32" stroke="#CBD5E1" stroke-width="1.2" />
          <line x1="12" y1="28" x2="66" y2="48" stroke="#CBD5E1" stroke-width="1.2" />
          <circle cx="11" cy="24" r="14" fill="#FFFFFF" stroke="#22E3D1" stroke-width="2" />
        </g>

        <!-- Right Court Resting Racket (above trust bar) -->
        <g transform="translate(830 565) rotate(-12)" opacity="0.42">
          <ellipse cx="150" cy="48" rx="112" ry="38" fill="rgba(56,189,248,0.08)" stroke="#93C5FD" stroke-width="4" />
          <line x1="58" y1="48" x2="242" y2="48" stroke="rgba(226,232,240,0.35)" stroke-width="1" />
          <line x1="88" y1="20" x2="88" y2="76" stroke="rgba(226,232,240,0.35)" stroke-width="1" />
          <line x1="128" y1="12" x2="128" y2="84" stroke="rgba(226,232,240,0.35)" stroke-width="1" />
          <line x1="168" y1="12" x2="168" y2="84" stroke="rgba(226,232,240,0.35)" stroke-width="1" />
          <line x1="208" y1="20" x2="208" y2="76" stroke="rgba(226,232,240,0.35)" stroke-width="1" />
          <line x1="38" y1="48" x2="-90" y2="52" stroke="#60A5FA" stroke-width="7" stroke-linecap="round" />
        </g>
      </svg>

      <!-- Top Header with Centered Logo + Subtle Back Link -->
      <header class="relative z-20 mx-auto flex w-full max-w-6xl items-center justify-between px-4 pt-6 sm:px-8">
        <a
          routerLink="/"
          class="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/15 transition-colors"
        >
          <span aria-hidden="true">←</span>
          <span class="hidden sm:inline">Back to Home</span>
          <span class="sm:hidden">Home</span>
        </a>

        <a routerLink="/" class="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14B8A6] rounded-lg">
          <app-tos-brand-logo theme="dark" />
        </a>

        <div class="w-16 sm:w-28 text-right">
          <a routerLink="/tournaments" class="text-xs font-semibold text-teal-300 hover:text-teal-200 transition-colors">
            Events
          </a>
        </div>
      </header>

      <!-- Centered Crisp White Login Card -->
      <main class="relative z-20 flex flex-1 items-center justify-center px-4 py-6 sm:py-8">
        <div class="w-full max-w-[430px] rounded-3xl bg-white p-7 sm:p-9 text-[#172033] shadow-[0_32px_80px_-16px_rgba(3,10,28,0.75)] ma-fade-up">
          <!-- Card Brand Header -->
          <div class="flex flex-col items-center text-center">
            <app-tos-brand-logo theme="light" />
            <h1 class="mt-4 text-2xl sm:text-[27px] font-extrabold tracking-tight text-[#0F1E33]">
              Welcome Back
            </h1>
            <p class="mt-1 text-sm text-slate-500">
              Login to your MatchArena account
            </p>
          </div>

          <!-- Status / Query Param Banners -->
          @if (sessionExpiredNotice()) {
            <div class="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900" role="status">
              Your previous session expired or you signed out cleanly. Please log in to continue.
            </div>
          }

          @if (verifiedNotice()) {
            <div class="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800" role="status">
              Email verified successfully! You can now sign in to your workspace.
            </div>
          }

          @if (error()) {
            <div class="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#B91C1C]" role="alert">
              <p>{{ error() }}</p>
              @if (pendingVerificationEmail()) {
                <button
                  type="button"
                  (click)="resendVerification()"
                  [disabled]="resending()"
                  class="mt-2 font-bold text-[#2563EB] underline hover:text-[#1D4ED8]"
                >
                  {{ resending() ? 'Sending...' : 'Resend verification email' }}
                </button>
              }
            </div>
          }

          <!-- Login Form -->
          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="mt-6 space-y-4" novalidate>
            <!-- Email Input -->
            <div>
              <label for="login-email" class="block text-xs font-semibold text-slate-600 mb-1.5">
                Email address
              </label>
              <div class="relative">
                <span class="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400" aria-hidden="true">
                  <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path stroke-linecap="round" stroke-linejoin="round" d="m3 7 9 6 9-6" />
                  </svg>
                </span>
                <input
                  id="login-email"
                  type="email"
                  formControlName="email"
                  autocomplete="email"
                  placeholder="Email address"
                  class="tos-input pl-10"
                />
              </div>
              @if (fieldError('email')) {
                <p class="mt-1 text-[11px] font-medium text-[#DC2626]">{{ fieldError('email') }}</p>
              }
            </div>

            <!-- Password Input -->
            <div>
              <label for="login-password" class="block text-xs font-semibold text-slate-600 mb-1.5">
                Password
              </label>
              <div class="relative">
                <span class="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400" aria-hidden="true">
                  <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                    <rect x="5" y="11" width="14" height="10" rx="2" />
                    <path stroke-linecap="round" d="M8 11V7a4 4 0 0 1 8 0v4" />
                  </svg>
                </span>
                <input
                  id="login-password"
                  [type]="showPassword() ? 'text' : 'password'"
                  formControlName="password"
                  autocomplete="current-password"
                  placeholder="Password"
                  class="tos-input pl-10 pr-12"
                />
                <button
                  type="button"
                  (click)="showPassword.set(!showPassword())"
                  [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                  class="absolute inset-y-0 right-2.5 flex items-center rounded-lg px-2 text-slate-400 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  @if (showPassword()) {
                    <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M3 3l18 18M10.58 10.58a2 2 0 0 0 2.83 2.83M9.88 5.09A9.77 9.77 0 0 1 12 4.88c5 0 9.27 3.11 11 7.12a11.77 11.77 0 0 1-3.17 4.41M6.61 6.61A11.8 11.8 0 0 0 1 12c1.73 4.01 6 7.12 11 7.12 1.65 0 3.23-.34 4.65-.95" />
                    </svg>
                  } @else {
                    <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  }
                </button>
              </div>
              @if (fieldError('password')) {
                <p class="mt-1 text-[11px] font-medium text-[#DC2626]">{{ fieldError('password') }}</p>
              }
            </div>

            <!-- Remember me & Forgot Password -->
            <div class="flex items-center justify-between text-xs pt-0.5">
              <label class="inline-flex items-center gap-2 text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  formControlName="rememberMe"
                  class="h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                />
                <span>Remember me</span>
              </label>
              <a routerLink="/auth/forgot-password" class="font-semibold text-[#2563EB] hover:underline">
                Forgot password?
              </a>
            </div>

            <!-- Bright Royal-Blue CTA matching Reference -->
            <button
              type="submit"
              [disabled]="submitting()"
              class="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0A6BFF] to-[#0052E0] px-5 py-3.5 text-sm font-bold text-white shadow-[0_12px_26px_-8px_rgba(10,107,255,0.5)] transition-all hover:brightness-105 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              @if (submitting()) {
                <span class="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true"></span>
                <span>Signing in...</span>
              } @else {
                <span>Log in</span>
                <span aria-hidden="true">→</span>
              }
            </button>
          </form>

          <!-- Divider & Register Organization Link -->
          <div class="mt-6 pt-5 border-t border-slate-100 text-center space-y-3">
            <p class="text-xs text-slate-600">
              Don't have an account?
              <a routerLink="/auth/register" class="font-bold text-[#2563EB] hover:underline ml-1">
                Register Organization
              </a>
            </p>
            <div class="flex items-center justify-center gap-4 text-[11px] text-slate-400">
              <a routerLink="/" class="hover:text-slate-600 transition-colors">Back to Home</a>
              <span aria-hidden="true">•</span>
              <a routerLink="/legal/privacy" class="hover:text-slate-600 transition-colors">Privacy Policy</a>
              <span aria-hidden="true">•</span>
              <a routerLink="/legal/terms" class="hover:text-slate-600 transition-colors">Terms</a>
            </div>
          </div>
        </div>
      </main>

      <!-- Bottom 3-Column Trust Strip matching Reference -->
      <footer class="relative z-20 mx-auto w-full max-w-2xl px-4 pb-6 pt-2">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-3 border-t border-white/15 pt-5 text-center">
          <div class="flex flex-col items-center gap-1">
            <svg class="h-5 w-5 text-slate-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 3 4 7v6c0 4.9 3.4 9.4 8 10 4.6-.6 8-5.1 8-10V7l-8-4Z" />
              <path stroke-linecap="round" stroke-linejoin="round" d="m9 12 2 2 4-4" />
            </svg>
            <p class="text-xs font-bold text-white">Secure &amp; Safe</p>
            <p class="text-[11px] text-slate-300/80">Your data is protected</p>
          </div>
          <div class="flex flex-col items-center gap-1">
            <svg class="h-5 w-5 text-slate-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z" />
            </svg>
            <p class="text-xs font-bold text-white">Fast &amp; Reliable</p>
            <p class="text-[11px] text-slate-300/80">Tournament operations</p>
          </div>
          <div class="flex flex-col items-center gap-1">
            <svg class="h-5 w-5 text-slate-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M17.5 19H9a5 5 0 0 1-.5-9.97A6 6 0 0 1 20 11a4 4 0 0 1-2.5 8Z" />
            </svg>
            <p class="text-xs font-bold text-white">Anywhere Access</p>
            <p class="text-[11px] text-slate-300/80">On web &amp; mobile</p>
          </div>
        </div>
      </footer>
    </div>
  `,
})
export class LoginPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(TosToastService);
  private readonly seo = inject(SeoService);

  protected readonly submitting = signal(false);
  protected readonly resending = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly pendingVerificationEmail = signal<string | null>(null);
  protected readonly sessionExpiredNotice = signal(false);
  protected readonly verifiedNotice = signal(false);

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    rememberMe: [true],
  });

  ngOnInit(): void {
    this.seo.update({
      title: 'Login — MatchArena Badminton Tournament Platform',
      description: 'Sign in to your MatchArena organization workspace to manage badminton tournaments, draws, courts, and live scoring.',
      path: '/auth/login',
    });
    const params = this.route.snapshot.queryParamMap;
    this.sessionExpiredNotice.set(params.get('expired') === '1');
    this.verifiedNotice.set(params.get('verified') === '1');
  }

  protected fieldError(controlName: 'email' | 'password'): string | null {
    const ctrl = this.form.controls[controlName];
    if (!ctrl.touched || ctrl.valid) return null;
    if (ctrl.hasError('required')) {
      return controlName === 'email' ? 'Email address is required.' : 'Password is required.';
    }
    if (ctrl.hasError('email')) return 'Enter a valid email address.';
    if (ctrl.hasError('minlength')) return 'Password must be at least 6 characters.';
    return 'Invalid value.';
  }

  onSubmit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.error.set(null);
    this.pendingVerificationEmail.set(null);

    const { email, password, rememberMe } = this.form.getRawValue();
    this.auth.login({ email: email.trim(), password, rememberMe }).subscribe({
      next: (me) => {
        this.submitting.set(false);
        this.toast.show({ title: 'Signed in successfully', description: me.fullName, tone: 'success' });
        const redirect = this.route.snapshot.queryParamMap.get('redirect');
        if (redirect && redirect.startsWith('/')) {
          void this.router.navigateByUrl(redirect);
          return;
        }
        if (me.platformAdmin && !me.activeOrganization) {
          void this.router.navigateByUrl('/platform-admin');
          return;
        }
        void this.router.navigateByUrl('/app/dashboard');
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        if (err instanceof HttpErrorResponse) {
          const code = (err.error as { errorCode?: string; code?: string } | null)?.errorCode
            ?? (err.error as { code?: string } | null)?.code;
          const message = (err.error as { message?: string } | null)?.message;

          if (err.status === 403 && code === 'EMAIL_NOT_VERIFIED') {
            this.pendingVerificationEmail.set(email.trim());
            this.error.set('Please verify your email address before signing in.');
            return;
          }
          if (err.status === 423 || code === 'ACCOUNT_DISABLED') {
            this.error.set('This account is disabled or temporarily restricted. Contact your administrator.');
            return;
          }
          this.error.set(message || 'Invalid email address or password.');
          return;
        }
        this.error.set('Unable to sign in right now. Please check your connection and try again.');
      },
    });
  }

  resendVerification(): void {
    const email = this.pendingVerificationEmail();
    if (!email || this.resending()) return;
    this.resending.set(true);
    this.auth.resendVerification(email).subscribe({
      next: () => {
        this.resending.set(false);
        this.toast.show({ title: 'Verification email sent. Please check your inbox.', tone: 'success' });
      },
      error: () => {
        this.resending.set(false);
        this.toast.show({ title: 'Could not resend verification email.', tone: 'error' });
      },
    });
  }
}
