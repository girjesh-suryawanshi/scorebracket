import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { of, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { MaAuthShellComponent } from '../../shared/layouts/ma-auth-shell.component';
import { TosFileUploadComponent } from '../../shared/ui/tos-file-upload.component';
import { TosFormFieldComponent } from '../../shared/ui/tos-form-field.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

const ONBOARDING_DRAFT_KEY = 'ma_org_onboarding_draft';

@Component({
  selector: 'app-onboarding-page',
  standalone: true,
  imports: [ReactiveFormsModule, MaAuthShellComponent, TosFormFieldComponent, TosFileUploadComponent],
  template: `
    <app-ma-auth-shell
      badgeText="Organization Onboarding"
      headline="Get Your Organization Ready on"
      accentHeadline="ScoreBracket"
      description="A few quick steps to set up your organization, configure sports and start your first tournament."
      panelImage="/images/org-register-panel.webp"
    >
      <div class="mx-auto w-full max-w-[980px] space-y-2.5">
        <!-- Top Right Org Pill matching Reference -->
        <div class="flex items-center justify-between gap-3">
          <span class="text-xs font-bold uppercase tracking-wider text-[#1D5BFF]">Organization Onboarding</span>
          <div class="flex items-center gap-2.5">
            <span
              class="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-600 shadow-xs"
              aria-hidden="true"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path stroke-linecap="round" stroke-linejoin="round" d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9Zm-4.27 13a2 2 0 0 1-3.46 0" />
              </svg>
            </span>
            <div class="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-[#172033] shadow-xs">
              <span class="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#1D5BFF] text-[10px] font-bold text-white">
                {{ orgInitials() }}
              </span>
              <span>{{ auth.activeOrganization()?.name || 'Your Organization' }}</span>
            </div>
          </div>
        </div>

        <section class="rounded-[20px] border border-slate-200/80 bg-white p-4 sm:px-6 sm:py-4 shadow-[0_18px_45px_-15px_rgba(15,23,42,0.1)] space-y-3.5">
          <div>
            <h1 class="text-[24px] sm:text-[26px] font-extrabold text-[#111827] tracking-tight">
              Set Up Your Organization
            </h1>
            <p class="text-xs sm:text-[13px] text-[#64748B] mt-0.5">
              Complete a few simple steps to configure <strong class="text-[#172033]">{{ auth.activeOrganization()?.name }}</strong> on ScoreBracket.
            </p>
          </div>

          <!-- Horizontal 4-Step Progress Stepper (Step 1 completed, Steps 2-4 completing setup) -->
          <div class="grid grid-cols-4 gap-2 pt-1">
            <div class="relative flex flex-col items-center text-center">
              <div class="absolute top-3.5 left-1/2 w-full h-[2px] bg-[#0A6BFF]" aria-hidden="true"></div>
              <span class="relative z-10 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#16A34A] text-xs font-bold text-white shadow-sm">
                ✓
              </span>
              <span class="mt-1.5 text-[11px] font-semibold text-[#16A34A]">Organization Details</span>
            </div>
            <div class="relative flex flex-col items-center text-center">
              <div class="absolute top-3.5 left-0 w-full h-[2px] bg-[#0A6BFF]" aria-hidden="true"></div>
              <span class="relative z-10 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0A6BFF] text-xs font-bold text-white shadow-sm">
                2
              </span>
              <span class="mt-1.5 text-[11px] font-bold text-[#111827]">Select Sports</span>
            </div>
            <div class="relative flex flex-col items-center text-center">
              <div class="absolute top-3.5 left-0 w-full h-[2px] bg-[#0A6BFF]/40" aria-hidden="true"></div>
              <span class="relative z-10 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0A6BFF] text-xs font-bold text-white shadow-sm">
                3
              </span>
              <span class="mt-1.5 text-[11px] font-bold text-[#111827]">Configure Settings</span>
            </div>
            <div class="relative flex flex-col items-center text-center">
              <div class="absolute top-3.5 right-1/2 w-1/2 h-[2px] bg-slate-200" aria-hidden="true"></div>
              <span class="relative z-10 inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#0A6BFF] bg-white text-xs font-bold text-[#0A6BFF]">
                4
              </span>
              <span class="mt-1.5 text-[11px] font-semibold text-[#64748B]">Finish</span>
            </div>
          </div>

          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4">
            <div class="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-[0_4px_20px_-6px_rgba(15,23,42,0.05)] space-y-5">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div class="flex items-center gap-3.5">
                  <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EAF1FF] text-[#1D5BFF]">
                    <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6l4 2m6-2a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z" />
                    </svg>
                  </div>
                  <div>
                    <h2 class="text-base sm:text-[17px] font-extrabold text-[#111827]">Complete Organization Onboarding</h2>
                    <p class="text-xs text-[#64748B]">Confirm sport preferences, organization type, timezone, and branding.</p>
                  </div>
                </div>
                <span class="rounded-full bg-[#EAF1FF] px-3.5 py-1 text-xs font-bold text-[#1D5BFF]">
                  Steps 2–4 of 4
                </span>
              </div>

              @if (error()) {
                <div class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#DC2626]" role="alert">
                  {{ error() }}
                </div>
              }

              <!-- Active Sport Card (Badminton active; multi-sport scalable architecture) -->
              <div class="rounded-xl border border-[#2563EB]/25 bg-[#F3F8FF] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div class="flex items-center gap-3">
                  <span class="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#0A6BFF] text-base text-white">🏸</span>
                  <div>
                    <p class="text-xs font-bold text-[#111827]">Badminton — Active Primary Sport</p>
                    <p class="text-[11px] text-[#64748B]">Includes BWF 21-point scoring, Singles/Doubles/Mixed formats, auto draws &amp; QR check-in.</p>
                  </div>
                </div>
                <span class="rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-bold text-emerald-700">✓ Enabled</span>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <app-tos-form-field label="Organization Type" forId="ob-type" [required]="true">
                  <select id="ob-type" class="tos-input" formControlName="orgType">
                    <option value="CLUB">Badminton Club</option>
                    <option value="ACADEMY">Badminton Academy</option>
                    <option value="ASSOCIATION">District / State Association</option>
                    <option value="SCHOOL">School / College / University</option>
                    <option value="CORPORATE">Corporate / Company</option>
                    <option value="INDEPENDENT">Independent Organizer</option>
                  </select>
                </app-tos-form-field>

                <app-tos-form-field label="Time Zone" forId="ob-tz" [required]="true">
                  <select id="ob-tz" class="tos-input" formControlName="timezone">
                    <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                    <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
                    <option value="Europe/London">Europe/London (GMT/BST)</option>
                    <option value="UTC">UTC</option>
                  </select>
                </app-tos-form-field>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <app-tos-form-field label="Official Contact Email" forId="ob-email" [required]="true">
                  <input id="ob-email" type="email" class="tos-input" formControlName="contactEmail" />
                </app-tos-form-field>

                <app-tos-form-field label="Official Contact Phone" forId="ob-phone" [required]="true">
                  <input id="ob-phone" type="tel" class="tos-input" formControlName="contactPhone" />
                </app-tos-form-field>
              </div>

              <app-tos-file-upload
                label="Organization Logo (Optional)"
                hint="PNG, JPG, or WEBP up to 2 MB (update or add your club emblem)"
                accept="image/png,image/jpeg,image/webp"
                [maxBytes]="2 * 1024 * 1024"
                (fileSelected)="selectedLogo.set($event)"
              />
            </div>

            <div class="flex items-center justify-end gap-3 pt-1">
              <button
                type="submit"
                [disabled]="submitting()"
                class="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0A6BFF] to-[#0052E0] px-7 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgba(10,107,255,0.55)] hover:brightness-105 transition-all disabled:opacity-60"
              >
                {{ submitting() ? 'Saving...' : 'Complete Setup & Go to Dashboard →' }}
              </button>
            </div>
          </form>
        </section>
      </div>
    </app-ma-auth-shell>
  `,
})
export class OnboardingPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(TosToastService);

  protected readonly selectedLogo = signal<File | null>(null);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    orgType: ['CLUB', [Validators.required]],
    timezone: ['Asia/Kolkata', [Validators.required]],
    contactEmail: ['', [Validators.required, Validators.email]],
    contactPhone: ['', [Validators.required]],
  });

  protected orgInitials(): string {
    const name = this.auth.activeOrganization()?.name?.trim();
    if (!name) return 'MA';
    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }

  ngOnInit(): void {
    const org = this.auth.activeOrganization();
    const user = this.auth.user();
    let draftOrgType: string | null = null;
    try {
      const raw = sessionStorage.getItem(ONBOARDING_DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { orgType?: string };
        draftOrgType = parsed.orgType ?? null;
      }
    } catch {
      // ignore storage errors
    }

    if (org) {
      this.form.patchValue({
        orgType: draftOrgType || org.orgType || 'CLUB',
        timezone: org.timezone || 'Asia/Kolkata',
        contactEmail: org.contactEmail || user?.email || '',
        contactPhone: org.contactPhone || '',
      });
    }
  }

  protected onSubmit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) {
      this.error.set('No active organization found for onboarding.');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);

    try {
      sessionStorage.removeItem(ONBOARDING_DRAFT_KEY);
    } catch {
      // ignore
    }

    const logoFile = this.selectedLogo();
    this.auth
      .completeOnboarding(orgId, this.form.getRawValue())
      .pipe(switchMap((org) => (logoFile ? this.auth.uploadLogo(org.id, logoFile) : of(org))))
      .subscribe({
        next: () => {
          this.submitting.set(false);
          this.toast.show({ title: 'Organization ready', tone: 'success' });
          void this.router.navigateByUrl('/app/dashboard');
        },
        error: (err: HttpErrorResponse) => {
          this.submitting.set(false);
          this.error.set(err.error?.detail || 'Unable to save onboarding details.');
        },
      });
  }
}
