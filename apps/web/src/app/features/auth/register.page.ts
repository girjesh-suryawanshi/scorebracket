import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnDestroy, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { of, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { MaAuthShellComponent } from '../../shared/layouts/ma-auth-shell.component';
import { TosFormFieldComponent } from '../../shared/ui/tos-form-field.component';

const ONBOARDING_DRAFT_KEY = 'ma_org_onboarding_draft';

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MaAuthShellComponent, TosFormFieldComponent],
  template: `
    <app-ma-auth-shell
      badgeText="Organization Onboarding"
      headline="Get Your Organization Ready on"
      accentHeadline="MatchArena"
      description="A few quick steps to set up your organization, configure sports and start your first tournament."
      panelImage="/images/org-register-panel.webp"
    >
      <div class="mx-auto w-full max-w-[940px] space-y-4">
        <!-- Top Utility Header Bar matching Reference -->
        <div class="flex items-center justify-between gap-3">
          <a
            routerLink="/"
            class="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#14243A] transition-colors"
          >
            <span aria-hidden="true">←</span> Back to Home
          </a>

          <div class="flex items-center gap-3">
            <span
              class="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-600 shadow-xs"
              aria-hidden="true"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path stroke-linecap="round" stroke-linejoin="round" d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9Zm-4.27 13a2 2 0 0 1-3.46 0" />
              </svg>
            </span>
            <a
              routerLink="/auth/login"
              class="inline-flex items-center gap-2.5 rounded-full border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-semibold text-[#172033] shadow-xs hover:border-[#2563EB]/40 hover:text-[#2563EB] transition-colors"
            >
              <span class="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#1D5BFF] text-[10px] font-bold text-white">
                MA
              </span>
              <span>Already registered? Log In</span>
            </a>
          </div>
        </div>

        <!-- Main Outer Card matching Reference -->
        <section class="rounded-[22px] border border-slate-200/80 bg-white p-5 sm:p-7 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.1)] space-y-5">
          <div>
            <h1 class="text-[24px] sm:text-[26px] font-extrabold text-[#111827] tracking-tight">
              Set Up Your Organization
            </h1>
            <p class="text-xs sm:text-[13px] text-[#64748B] mt-0.5">
              Complete a few simple steps to configure your organization on MatchArena.
            </p>
          </div>

          <!-- Horizontal 4-Step Progress Stepper -->
          <div class="grid grid-cols-4 gap-2 pt-1">
            <!-- Step 1 Active -->
            <div class="relative flex flex-col items-center text-center">
              <div class="absolute top-3.5 left-1/2 w-full h-[2px] bg-[#0A6BFF]/25" aria-hidden="true">
                <div class="h-full w-1/2 bg-[#0A6BFF]"></div>
              </div>
              <span class="relative z-10 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0A6BFF] text-xs font-bold text-white shadow-sm">
                1
              </span>
              <span class="mt-1.5 text-[11px] font-bold text-[#111827]">Organization Details</span>
            </div>

            <!-- Step 2 -->
            <div class="relative flex flex-col items-center text-center">
              <div class="absolute top-3.5 left-0 w-full h-[2px] bg-slate-200" aria-hidden="true"></div>
              <span class="relative z-10 inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-slate-300 bg-white text-xs font-bold text-slate-500">
                2
              </span>
              <span class="mt-1.5 text-[11px] font-medium text-[#64748B]">Select Sports</span>
            </div>

            <!-- Step 3 -->
            <div class="relative flex flex-col items-center text-center">
              <div class="absolute top-3.5 left-0 w-full h-[2px] bg-slate-200" aria-hidden="true"></div>
              <span class="relative z-10 inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-slate-300 bg-white text-xs font-bold text-slate-500">
                3
              </span>
              <span class="mt-1.5 text-[11px] font-medium text-[#64748B]">Configure Settings</span>
            </div>

            <!-- Step 4 -->
            <div class="relative flex flex-col items-center text-center">
              <div class="absolute top-3.5 right-1/2 w-1/2 h-[2px] bg-slate-200" aria-hidden="true"></div>
              <span class="relative z-10 inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-slate-300 bg-white text-xs font-bold text-slate-500">
                4
              </span>
              <span class="mt-1.5 text-[11px] font-medium text-[#64748B]">Finish</span>
            </div>
          </div>

          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4" novalidate>
            <!-- Inner Light-Bordered Sub-Card matching Reference -->
            <div class="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-[0_4px_20px_-6px_rgba(15,23,42,0.05)] space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div class="flex items-center gap-3.5">
                  <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EAF1FF] text-[#1D5BFF]">
                    <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-4h6v4M9 10h.01M15 10h.01M9 14h.01M15 14h.01" />
                    </svg>
                  </div>
                  <div>
                    <h2 class="text-base sm:text-[17px] font-extrabold text-[#111827]">Create Your Organization</h2>
                    <p class="text-xs text-[#64748B]">Add basic information about your organization.</p>
                  </div>
                </div>
                <span class="rounded-full bg-[#EAF1FF] px-3.5 py-1 text-xs font-bold text-[#1D5BFF]">
                  Step 1 of 4
                </span>
              </div>

              @if (serverError()) {
                <div class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#DC2626]" role="alert">
                  {{ serverError() }}
                </div>
              }

              <!-- Row 1: Organization Name & Organization Type -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <app-tos-form-field
                  label="Organization Name"
                  forId="reg-org-name"
                  [required]="true"
                  [error]="fieldError('organizationName', 'Organization name is required.')"
                >
                  <div class="relative">
                    <span class="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400" aria-hidden="true">
                      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M3 21h18M5 21V7l7-4 7 4v14M9 10h.01M15 10h.01" />
                      </svg>
                    </span>
                    <input
                      id="reg-org-name"
                      type="text"
                      class="tos-input pl-10"
                      formControlName="organizationName"
                      placeholder="City Sports Club"
                    />
                  </div>
                </app-tos-form-field>

                <app-tos-form-field label="Organization Type" forId="reg-org-type" [required]="true">
                  <div class="relative">
                    <span class="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400" aria-hidden="true">
                      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm11 10v-2a4 4 0 0 0-3-3.87" />
                      </svg>
                    </span>
                    <select id="reg-org-type" class="tos-input pl-10" formControlName="orgType">
                      <option value="CLUB">Sports Club</option>
                      <option value="ACADEMY">Badminton Academy</option>
                      <option value="ASSOCIATION">District / State Association</option>
                      <option value="SCHOOL">School / College / University</option>
                      <option value="CORPORATE">Corporate / Company</option>
                      <option value="INDEPENDENT">Independent Organizer</option>
                    </select>
                  </div>
                </app-tos-form-field>
              </div>

              <!-- Row 2: Administrator Name & Phone Number -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <app-tos-form-field
                  label="Administrator Name"
                  forId="reg-admin-name"
                  [required]="true"
                  [error]="fieldError('administratorName', 'Administrator name is required.')"
                >
                  <div class="relative">
                    <span class="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400" aria-hidden="true">
                      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />
                      </svg>
                    </span>
                    <input
                      id="reg-admin-name"
                      type="text"
                      class="tos-input pl-10"
                      formControlName="administratorName"
                      placeholder="Rahul Sharma"
                    />
                  </div>
                </app-tos-form-field>

                <app-tos-form-field
                  label="Phone Number"
                  forId="reg-phone"
                  [required]="true"
                  [error]="fieldError('phone', 'Phone number is required.')"
                >
                  <div class="relative">
                    <span class="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400" aria-hidden="true">
                      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92Z" />
                      </svg>
                    </span>
                    <input
                      id="reg-phone"
                      type="tel"
                      class="tos-input pl-10"
                      formControlName="phone"
                      placeholder="+91 98765 43210"
                    />
                  </div>
                </app-tos-form-field>
              </div>

              <!-- Row 3: Work Email & Password -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <app-tos-form-field
                  label="Work Email"
                  forId="reg-email"
                  [required]="true"
                  [error]="fieldError('email', 'Enter a valid work email address.')"
                >
                  <div class="relative">
                    <span class="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400" aria-hidden="true">
                      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                        <rect x="3" y="5" width="18" height="14" rx="2" />
                        <path stroke-linecap="round" stroke-linejoin="round" d="m3 7 9 6 9-6" />
                      </svg>
                    </span>
                    <input
                      id="reg-email"
                      type="email"
                      class="tos-input pl-10"
                      formControlName="email"
                      placeholder="contact@citysportsclub.com"
                    />
                  </div>
                </app-tos-form-field>

                <app-tos-form-field
                  label="Password"
                  forId="reg-password"
                  [required]="true"
                  hint="Min 8 characters with a number and symbol."
                  [error]="fieldError('password', 'Min 8 characters with a number and symbol.')"
                >
                  <div class="relative">
                    <span class="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400" aria-hidden="true">
                      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                        <rect x="5" y="11" width="14" height="10" rx="2" />
                        <path stroke-linecap="round" d="M8 11V7a4 4 0 0 1 8 0v4" />
                      </svg>
                    </span>
                    <input
                      id="reg-password"
                      [type]="showPassword() ? 'text' : 'password'"
                      class="tos-input pl-10 pr-14"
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

              <!-- Row 4: City, State, Country matching Reference 3-column Location Row -->
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <app-tos-form-field label="City" forId="reg-city">
                  <div class="relative">
                    <span class="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400" aria-hidden="true">
                      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0Z" />
                        <circle cx="12" cy="10" r="3" />
                      </svg>
                    </span>
                    <input id="reg-city" type="text" class="tos-input pl-10" formControlName="city" placeholder="Indore" />
                  </div>
                </app-tos-form-field>

                <app-tos-form-field label="State" forId="reg-state">
                  <input id="reg-state" type="text" class="tos-input" formControlName="state" placeholder="Madhya Pradesh" />
                </app-tos-form-field>

                <app-tos-form-field label="Country" forId="reg-country" [required]="true">
                  <select id="reg-country" class="tos-input" formControlName="country">
                    <option value="India">🇮🇳 India</option>
                    <option value="Singapore">🇸🇬 Singapore</option>
                    <option value="Malaysia">🇲🇾 Malaysia</option>
                    <option value="United Kingdom">🇬🇧 United Kingdom</option>
                    <option value="United States">🇺🇸 United States</option>
                  </select>
                </app-tos-form-field>
              </div>

              <!-- Row 5: Website (Optional) + Terms Consent -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end">
                <app-tos-form-field label="Website (Optional)" forId="reg-website">
                  <div class="relative">
                    <span class="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400" aria-hidden="true">
                      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                        <circle cx="12" cy="12" r="10" />
                        <path stroke-linecap="round" d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z" />
                      </svg>
                    </span>
                    <input
                      id="reg-website"
                      type="text"
                      class="tos-input pl-10"
                      formControlName="website"
                      placeholder="www.citysportsclub.com"
                    />
                  </div>
                </app-tos-form-field>

                <label class="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#475569] cursor-pointer">
                  <input type="checkbox" formControlName="acceptTerms" class="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#0A6BFF]" />
                  <span>
                    I agree to the
                    <a routerLink="/legal/terms" class="font-semibold text-[#1D5BFF] hover:underline">Terms of Service</a>
                    and
                    <a routerLink="/legal/privacy" class="font-semibold text-[#1D5BFF] hover:underline">Privacy Policy</a>
                    of MatchArena.
                  </span>
                </label>
              </div>

              <!-- Row 6: Organization Logo Upload + Preview + Tips Panel matching Reference -->
              <div class="space-y-2 pt-1">
                <span class="block text-xs font-semibold text-[#172033]">
                  Organization Logo <span class="font-normal text-[#64748B]">(Optional)</span>
                </span>
                <div class="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch">
                  <!-- Dropzone -->
                  <label
                    class="md:col-span-5 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-[#F8FAFF] px-4 py-4 text-center cursor-pointer hover:border-[#1D5BFF] hover:bg-[#EFF5FF] transition-colors"
                    (dragover)="$event.preventDefault()"
                    (drop)="onDropLogo($event)"
                  >
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      class="sr-only"
                      (change)="onLogoSelected($event)"
                    />
                    <span class="mb-1.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#EAF1FF] text-[#1D5BFF]">
                      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4m14-7-5-5-5 5m5-5v12" />
                      </svg>
                    </span>
                    <span class="text-xs font-medium text-[#1E293B]">
                      Drag &amp; drop your logo here or <span class="font-bold text-[#1D5BFF] underline">click to upload</span>
                    </span>
                    <span class="mt-0.5 text-[11px] text-[#64748B]">PNG, JPG, WEBP (max 2 MB)</span>
                  </label>

                  <!-- Preview Box -->
                  <div class="md:col-span-3 relative flex items-center justify-center rounded-xl border border-slate-200 bg-white p-3">
                    @if (logoPreviewUrl()) {
                      <img [src]="logoPreviewUrl()" alt="Organization logo preview" class="h-20 w-20 rounded-xl object-contain" />
                      <button
                        type="button"
                        aria-label="Remove selected logo"
                        (click)="clearLogo()"
                        class="absolute -top-2 -right-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-600 text-xs font-bold text-white shadow-sm hover:bg-slate-800"
                      >
                        ×
                      </button>
                    } @else {
                      <div class="flex flex-col items-center text-center gap-1">
                        <div class="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-[#F59E0B] via-[#061A40] to-[#1D5BFF] text-white shadow-sm font-extrabold text-[11px] tracking-wide">
                          CLUB
                        </div>
                        <span class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Logo Preview</span>
                      </div>
                    }
                  </div>

                  <!-- Tips for a Good Logo Box -->
                  <div class="md:col-span-4 rounded-xl bg-[#EDF3FC] p-3.5 text-[11px] text-[#334155]">
                    <p class="font-bold text-[#111827] flex items-center gap-1.5 mb-1.5">
                      <span class="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#1D5BFF] text-[10px] font-bold text-white">i</span>
                      Tips for a good logo:
                    </p>
                    <ul class="space-y-1 text-[#475569] list-disc list-inside">
                      <li>Use a square or round logo</li>
                      <li>Recommended size: 512 × 512 px</li>
                      <li>File type: PNG, JPG or WEBP</li>
                      <li>Max file size: 2 MB</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            <!-- Bottom Action Footer Row matching Reference -->
            <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
              <a
                routerLink="/"
                class="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-2.5 text-sm font-semibold text-[#334155] hover:bg-slate-50 transition-colors"
              >
                Cancel
              </a>

              <button
                type="submit"
                [disabled]="submitting()"
                class="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0A6BFF] to-[#0052E0] px-7 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgba(10,107,255,0.55)] hover:brightness-105 transition-all disabled:opacity-60"
              >
                @if (submitting()) {
                  <span class="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true"></span>
                  <span>Creating Organization...</span>
                } @else {
                  <span>Create Organization →</span>
                }
              </button>
            </div>
          </form>
        </section>
      </div>
    </app-ma-auth-shell>
  `,
})
export class RegisterPage implements OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly showPassword = signal(false);
  protected readonly submitting = signal(false);
  protected readonly serverError = signal<string | null>(null);
  protected readonly selectedLogo = signal<File | null>(null);
  protected readonly logoPreviewUrl = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    organizationName: ['', [Validators.required, Validators.maxLength(160)]],
    orgType: ['CLUB', [Validators.required]],
    administratorName: ['', [Validators.required, Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(180)]],
    password: ['', [Validators.required, Validators.pattern(/^(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}$/)]],
    country: ['India', [Validators.required]],
    state: [''],
    city: [''],
    website: [''],
    phone: ['', [Validators.required, Validators.maxLength(32)]],
    acceptTerms: [false, [Validators.requiredTrue]],
  });

  ngOnDestroy(): void {
    this.revokePreviewUrl();
  }

  protected fieldError(name: keyof typeof this.form.controls, msg: string): string | null {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty) ? msg : null;
  }

  protected onLogoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.applyLogoFile(file);
    }
  }

  protected onDropLogo(event: DragEvent): void {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.applyLogoFile(file);
    }
  }

  protected clearLogo(): void {
    this.selectedLogo.set(null);
    this.revokePreviewUrl();
    this.logoPreviewUrl.set(null);
  }

  private applyLogoFile(file: File): void {
    if (file.size > 2 * 1024 * 1024) {
      this.serverError.set('Organization logo must be 2 MB or smaller.');
      return;
    }
    this.selectedLogo.set(file);
    this.revokePreviewUrl();
    if (typeof URL !== 'undefined') {
      this.logoPreviewUrl.set(URL.createObjectURL(file));
    }
  }

  private revokePreviewUrl(): void {
    const url = this.logoPreviewUrl();
    if (url && typeof URL !== 'undefined') {
      URL.revokeObjectURL(url);
    }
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

    const raw = this.form.getRawValue();
    try {
      sessionStorage.setItem(
        ONBOARDING_DRAFT_KEY,
        JSON.stringify({
          orgType: raw.orgType,
          city: raw.city,
          state: raw.state,
          website: raw.website,
        }),
      );
    } catch {
      // ignore storage errors
    }

    const logoFile = this.selectedLogo();
    this.auth
      .registerOrganization({
        organizationName: raw.organizationName,
        administratorName: raw.administratorName,
        email: raw.email,
        password: raw.password,
        country: raw.country,
        phone: raw.phone,
        acceptTerms: raw.acceptTerms,
      })
      .pipe(
        switchMap((me) => {
          const orgId = me.activeOrganization?.id;
          return logoFile && orgId ? this.auth.uploadLogo(orgId, logoFile) : of(me);
        }),
      )
      .subscribe({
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
