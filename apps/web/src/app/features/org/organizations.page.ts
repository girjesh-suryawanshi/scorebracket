import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { TenantService, UserOrganizationView } from '../../core/auth/tenant.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosFormFieldComponent } from '../../shared/ui/tos-form-field.component';
import { TosModalShellComponent } from '../../shared/ui/tos-modal.component';
import { TosStatePanelComponent } from '../../shared/ui/tos-state-panel.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-organizations-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    AdminLayoutComponent,
    TosStatusBadgeComponent,
    TosModalShellComponent,
    TosFormFieldComponent,
    TosStatePanelComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="My Organizations"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-5xl mx-auto space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 class="text-2xl font-bold text-[#06182F]">My Organizations</h1>
            <p class="text-sm text-[#64748B]">Switch active tenant workspace or create a new organization.</p>
          </div>
          <button type="button" class="tos-btn-primary" (click)="createModalOpen.set(true)">
            + Create Organization
          </button>
        </div>

        @if (loading()) {
          <app-tos-state-panel kind="loading" title="Loading organizations" />
        } @else {
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            @for (item of orgs(); track item.organization.id) {
              <article class="tos-card p-5 flex flex-col justify-between gap-4">
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <h2 class="text-base font-bold text-[#0F172A]">{{ item.organization.name }}</h2>
                    <p class="text-xs text-[#64748B] mt-0.5">
                      {{ item.organization.orgType }} · {{ item.organization.country }} · {{ item.organization.timezone }}
                    </p>
                  </div>
                  @if (auth.activeOrganization()?.id === item.organization.id) {
                    <app-tos-status-badge label="Active" tone="success" [dot]="true" />
                  } @else {
                    <app-tos-status-badge [label]="item.roleCode" tone="info" />
                  }
                </div>

                <div class="flex items-center justify-between pt-2 border-t border-[#E2E8F0] text-xs">
                  <span class="text-[#64748B]">Role: <strong class="text-[#0F172A]">{{ item.roleName }}</strong></span>
                  @if (auth.activeOrganization()?.id !== item.organization.id) {
                    <button
                      type="button"
                      class="tos-btn-secondary !min-h-[32px] !px-3 text-xs"
                      (click)="onSwitch(item.organization.id)"
                    >
                      Switch Workspace
                    </button>
                  }
                </div>
              </article>
            }
          </div>
        }
      </div>

      <app-tos-modal-shell
        [open]="createModalOpen()"
        title="Create Organization"
        subtitle="Create a new isolated tenant workspace"
        (closed)="createModalOpen.set(false)"
      >
        <form id="create-org-form" [formGroup]="form" (ngSubmit)="onCreate()" class="space-y-4">
          <app-tos-form-field label="Organization Name" forId="new-org-name" [required]="true">
            <input id="new-org-name" type="text" class="tos-input" formControlName="name" placeholder="Mumbai Shuttle Club" />
          </app-tos-form-field>
          <app-tos-form-field label="Country" forId="new-org-country" [required]="true">
            <input id="new-org-country" type="text" class="tos-input" formControlName="country" />
          </app-tos-form-field>
        </form>
        <div modalActions class="flex gap-2">
          <button type="button" class="tos-btn-secondary" (click)="createModalOpen.set(false)">Cancel</button>
          <button type="submit" form="create-org-form" class="tos-btn-primary" [disabled]="saving()">
            {{ saving() ? 'Creating...' : 'Create' }}
          </button>
        </div>
      </app-tos-modal-shell>
    </app-admin-layout>
  `,
})
export class OrganizationsPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly tenant = inject(TenantService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(TosToastService);

  protected readonly orgs = signal<UserOrganizationView[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly createModalOpen = signal(false);

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(160)]],
    country: ['India', [Validators.required, Validators.maxLength(80)]],
  });

  ngOnInit(): void {
    this.loadOrgs();
  }

  protected loadOrgs(): void {
    this.loading.set(true);
    this.tenant.listMyOrganizations().subscribe({
      next: (list) => {
        this.orgs.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected onSwitch(orgId: string): void {
    this.tenant.switchOrganization(orgId).subscribe({
      next: (me) => {
        this.auth.setCurrentUser(me);
        this.toast.show({ title: `Switched to ${me.activeOrganization?.name}`, tone: 'success' });
      },
      error: (err: HttpErrorResponse) => {
        this.toast.show({ title: err.error?.detail || 'Switch failed', tone: 'error' });
      },
    });
  }

  protected onCreate(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const { name, country } = this.form.getRawValue();
    this.tenant.createOrganization(name, country).subscribe({
      next: async () => {
        await this.auth.reloadSession();
        this.saving.set(false);
        this.createModalOpen.set(false);
        this.form.reset({ name: '', country: 'India' });
        this.toast.show({ title: 'Organization created', tone: 'success' });
        this.loadOrgs();
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.toast.show({ title: err.error?.detail || 'Create failed', tone: 'error' });
      },
    });
  }
}
