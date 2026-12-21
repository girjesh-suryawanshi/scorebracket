import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { TranslationService } from '../../core/i18n/translation.service';
import { OrganizationAdminService } from '../../core/org/organization-admin.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosFileUploadComponent } from '../../shared/ui/tos-file-upload.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-org-settings-page',
  standalone: true,
  imports: [ReactiveFormsModule, AdminLayoutComponent, TosFileUploadComponent],
  template: `
    <app-admin-layout
      headerTitle="Organization Settings"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 class="text-2xl font-bold text-[#06182F]">Organization Profile &amp; Branding</h1>
          <p class="text-sm text-[#64748B]">Configure workspace identity, regional timezone, language locale, and logo branding.</p>
        </div>

        <form [formGroup]="form" (ngSubmit)="saveSettings()" class="tos-card p-6 space-y-5">
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label for="org-name" class="block text-xs font-semibold text-[#334155] mb-1">Organization Name</label>
              <input id="org-name" type="text" formControlName="name" class="tos-input" />
            </div>
            <div>
              <label for="org-type" class="block text-xs font-semibold text-[#334155] mb-1">Organization Type</label>
              <select id="org-type" formControlName="orgType" class="tos-input">
                <option value="CLUB">Badminton Club</option>
                <option value="ACADEMY">Badminton Academy</option>
                <option value="ASSOCIATION">District / State Association</option>
                <option value="UNIVERSITY">University / College</option>
                <option value="CORPORATE">Corporate Sports Desk</option>
              </select>
            </div>
            <div>
              <label for="org-country" class="block text-xs font-semibold text-[#334155] mb-1">Country</label>
              <input id="org-country" type="text" formControlName="country" class="tos-input" />
            </div>
            <div>
              <label for="org-tz" class="block text-xs font-semibold text-[#334155] mb-1">Timezone (IANA)</label>
              <select id="org-tz" formControlName="timezone" class="tos-input">
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="UTC">UTC</option>
                <option value="Asia/Singapore">Asia/Singapore</option>
                <option value="Europe/London">Europe/London</option>
              </select>
            </div>
            <div>
              <label for="org-locale" class="block text-xs font-semibold text-[#334155] mb-1">Default UI Locale</label>
              <select id="org-locale" formControlName="defaultLocale" class="tos-input">
                <option value="en-IN">English (India)</option>
                <option value="hi-IN">हिन्दी (भारत)</option>
              </select>
            </div>
            <div>
              <label for="org-brand-color" class="block text-xs font-semibold text-[#334155] mb-1">Primary Accent Hex</label>
              <input id="org-brand-color" type="text" formControlName="brandColor" class="tos-input font-mono" />
            </div>
            <div>
              <label for="org-email" class="block text-xs font-semibold text-[#334155] mb-1">Contact Email</label>
              <input id="org-email" type="email" formControlName="contactEmail" class="tos-input" />
            </div>
            <div>
              <label for="org-phone" class="block text-xs font-semibold text-[#334155] mb-1">Contact Phone</label>
              <input id="org-phone" type="text" formControlName="contactPhone" class="tos-input" />
            </div>
          </div>

          <div class="flex justify-end">
            <button type="submit" class="tos-btn-primary" [disabled]="form.invalid || saving()">
              {{ saving() ? 'Saving...' : 'Save Settings' }}
            </button>
          </div>
        </form>

        <section class="tos-card p-6 space-y-4">
          <div>
            <h2 class="text-base font-bold text-[#0F172A]">Organization Logo</h2>
            <p class="text-xs text-[#64748B]">Accepted formats: PNG, JPEG, or WEBP up to 2 MB (magic-byte verified on server).</p>
          </div>
          <app-tos-file-upload
            label="Upload Organization Logo"
            accept="image/png,image/jpeg,image/webp"
            (fileSelected)="onLogoSelected($event)"
          />
          @if (auth.activeOrganization()?.logoAssetId; as assetId) {
            <p class="text-xs text-[#10B981] font-medium">Active Logo Asset ID: {{ assetId }}</p>
          }
        </section>
      </div>
    </app-admin-layout>
  `,
})
export class OrgSettingsPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly orgAdmin = inject(OrganizationAdminService);
  private readonly toast = inject(TosToastService);
  private readonly i18n = inject(TranslationService);

  protected readonly saving = signal(false);

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(160)]],
    orgType: ['CLUB', Validators.required],
    country: ['India', Validators.required],
    timezone: ['Asia/Kolkata', Validators.required],
    defaultLocale: ['en-IN', Validators.required],
    brandColor: ['#0755FF', [Validators.required, Validators.pattern(/^#[0-9A-Fa-f]{6}$/)]],
    contactEmail: ['', Validators.email],
    contactPhone: [''],
  });

  ngOnInit(): void {
    const org = this.auth.activeOrganization();
    if (org) {
      this.form.patchValue({
        name: org.name,
        orgType: org.orgType,
        country: org.country,
        timezone: org.timezone,
        defaultLocale: org.defaultLocale ?? 'en-IN',
        brandColor: org.brandColor ?? '#0755FF',
        contactEmail: org.contactEmail ?? '',
        contactPhone: org.contactPhone ?? '',
      });
    }
  }

  protected saveSettings(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId || this.form.invalid) {
      return;
    }
    this.saving.set(true);
    const val = this.form.getRawValue();
    this.orgAdmin.updateOrganization(orgId, val).subscribe({
      next: (updatedOrg) => {
        if (val.defaultLocale === 'en-IN' || val.defaultLocale === 'hi-IN') {
          this.i18n.setLocale(val.defaultLocale);
        }
        const current = this.auth.user();
        if (current) {
          this.auth.setCurrentUser({ ...current, activeOrganization: updatedOrg });
        }
        this.saving.set(false);
        this.toast.show({ title: 'Organization settings updated.', tone: 'success' });
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.show({ title: err?.error?.detail ?? 'Unable to update organization settings.', tone: 'error' });
      },
    });
  }

  protected onLogoSelected(file: File): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) {
      return;
    }
    this.orgAdmin.uploadLogo(orgId, file).subscribe({
      next: (updatedOrg) => {
        const current = this.auth.user();
        if (current) {
          this.auth.setCurrentUser({ ...current, activeOrganization: updatedOrg });
        }
        this.toast.show({ title: 'Organization logo uploaded.', tone: 'success' });
      },
      error: (err) => {
        this.toast.show({ title: err?.error?.detail ?? 'Logo upload failed.', tone: 'error' });
      },
    });
  }
}
