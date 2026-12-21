import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { switchMap, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosFileUploadComponent } from '../../shared/ui/tos-file-upload.component';
import { TosFormFieldComponent } from '../../shared/ui/tos-form-field.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-onboarding-page',
  standalone: true,
  imports: [ReactiveFormsModule, TosBrandLogoComponent, TosFormFieldComponent, TosFileUploadComponent],
  template: `
    <div class="min-h-screen bg-[#F5F7FC] py-10 px-4">
      <div class="max-w-2xl mx-auto space-y-6">
        <div class="flex items-center justify-between">
          <app-tos-brand-logo theme="light" />
          <span class="text-xs font-semibold text-[#0755FF] bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
            Organization Setup
          </span>
        </div>

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="tos-card p-6 sm:p-8 space-y-5">
          <div>
            <h1 class="text-2xl font-extrabold text-[#06182F]">Complete Organization Onboarding</h1>
            <p class="text-sm text-[#64748B] mt-1">
              Configure organization type, timezone, contact details, and optional branding for
              <strong class="text-[#0F172A]">{{ auth.activeOrganization()?.name }}</strong>.
            </p>
          </div>

          @if (error()) {
            <div class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-[#B91C1C]" role="alert">
              {{ error() }}
            </div>
          }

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
            hint="PNG, JPG, or WEBP up to 2 MB"
            accept="image/png,image/jpeg,image/webp"
            [maxBytes]="2 * 1024 * 1024"
            (fileSelected)="selectedLogo.set($event)"
          />

          <div class="flex items-center justify-end gap-3 pt-2">
            <button type="submit" class="tos-btn-primary" [disabled]="submitting()">
              {{ submitting() ? 'Saving...' : 'Complete Setup & Go to Dashboard →' }}
            </button>
          </div>
        </form>
      </div>
    </div>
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

  ngOnInit(): void {
    const org = this.auth.activeOrganization();
    const user = this.auth.user();
    if (org) {
      this.form.patchValue({
        orgType: org.orgType || 'CLUB',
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
