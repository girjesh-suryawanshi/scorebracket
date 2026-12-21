import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal, TemplateRef, ViewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { InvitationDto, OrgMemberView, TenantService } from '../../core/auth/tenant.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TableColumn, TosDataTableComponent } from '../../shared/ui/tos-data-table.component';
import { TosFormFieldComponent } from '../../shared/ui/tos-form-field.component';
import { TosModalShellComponent } from '../../shared/ui/tos-modal.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-team-roles-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    AdminLayoutComponent,
    TosDataTableComponent,
    TosStatusBadgeComponent,
    TosModalShellComponent,
    TosFormFieldComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Team & Roles"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-6xl mx-auto space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 class="text-2xl font-bold text-[#06182F]">Team &amp; Roles</h1>
            <p class="text-sm text-[#64748B]">Manage organization members, RBAC roles, and pending invitations.</p>
          </div>
          @if (canManageMembers()) {
            <button type="button" class="tos-btn-primary" (click)="inviteModalOpen.set(true)">
              + Invite Member
            </button>
          }
        </div>

        <app-tos-data-table
          [columns]="columns"
          [rows]="members()"
          [loading]="loading()"
          [totalItems]="members().length"
        />

        <ng-template #roleCell let-row>
          <app-tos-status-badge [label]="row.roleName" tone="info" />
        </ng-template>

        <ng-template #actionsCell let-row>
          @if (canManageMembers()) {
            <div class="flex items-center gap-2">
              <select
                class="rounded-md border border-[#E2E8F0] px-2 py-1 text-xs bg-white"
                [value]="row.roleCode"
                aria-label="Member role"
                (change)="onRoleChange(row, $any($event.target).value)"
              >
                @for (r of roleOptions; track r.code) {
                  <option [value]="r.code">{{ r.label }}</option>
                }
              </select>
              <button
                type="button"
                class="text-xs font-medium text-[#DC2626] hover:underline cursor-pointer"
                (click)="onRemoveMember(row)"
              >
                Remove
              </button>
            </div>
          } @else {
            <span class="text-xs text-[#64748B]">Read-only</span>
          }
        </ng-template>

        @if (canManageMembers()) {
          <section class="tos-card p-5 space-y-3">
            <h2 class="text-base font-bold text-[#0F172A]">Invitations</h2>
            @if (invitations().length === 0) {
              <p class="text-sm text-[#64748B]">No invitations sent yet.</p>
            } @else {
              <div class="divide-y divide-[#E2E8F0] text-sm">
                @for (inv of invitations(); track inv.id) {
                  <div class="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p class="font-semibold text-[#0F172A]">{{ inv.email }}</p>
                      <p class="text-xs text-[#64748B]">Role: {{ inv.roleName }}</p>
                    </div>
                    <div class="flex items-center gap-3">
                      <app-tos-status-badge
                        [label]="inv.status"
                        [tone]="inv.status === 'PENDING' ? 'warning' : inv.status === 'ACCEPTED' ? 'success' : 'neutral'"
                      />
                      @if (inv.status === 'PENDING') {
                        <button
                          type="button"
                          class="text-xs font-medium text-[#DC2626] hover:underline cursor-pointer"
                          (click)="onRevoke(inv.id)"
                        >
                          Revoke
                        </button>
                      }
                    </div>
                  </div>
                }
              </div>
            }
          </section>
        }
      </div>

      <app-tos-modal-shell
        [open]="inviteModalOpen()"
        title="Invite Team Member"
        subtitle="Send an expiring single-use organization invitation"
        (closed)="inviteModalOpen.set(false)"
      >
        <form id="invite-form" [formGroup]="inviteForm" (ngSubmit)="onInvite()" class="space-y-4">
          <app-tos-form-field label="Email Address" forId="invite-email" [required]="true">
            <input id="invite-email" type="email" class="tos-input" formControlName="email" placeholder="director@club.org" />
          </app-tos-form-field>

          <app-tos-form-field label="Role" forId="invite-role" [required]="true">
            <select id="invite-role" class="tos-input" formControlName="roleCode">
              @for (r of roleOptions; track r.code) {
                <option [value]="r.code">{{ r.label }}</option>
              }
            </select>
          </app-tos-form-field>
        </form>
        <div modalActions class="flex gap-2">
          <button type="button" class="tos-btn-secondary" (click)="inviteModalOpen.set(false)">Cancel</button>
          <button type="submit" form="invite-form" class="tos-btn-primary" [disabled]="saving()">
            {{ saving() ? 'Sending...' : 'Send Invitation' }}
          </button>
        </div>
      </app-tos-modal-shell>
    </app-admin-layout>
  `,
})
export class TeamRolesPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly tenant = inject(TenantService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(TosToastService);

  @ViewChild('roleCell', { static: true }) roleCell!: TemplateRef<{ $implicit: OrgMemberView; row: OrgMemberView }>;
  @ViewChild('actionsCell', { static: true }) actionsCell!: TemplateRef<{ $implicit: OrgMemberView; row: OrgMemberView }>;

  protected readonly members = signal<OrgMemberView[]>([]);
  protected readonly invitations = signal<InvitationDto[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly inviteModalOpen = signal(false);

  protected columns: TableColumn<OrgMemberView>[] = [];
  protected readonly roleOptions = [
    { code: 'ORG_OWNER', label: 'Organization Owner' },
    { code: 'ORG_ADMIN', label: 'Organization Admin' },
    { code: 'TOURNAMENT_DIRECTOR', label: 'Tournament Director' },
    { code: 'REGISTRATION_MANAGER', label: 'Registration Manager' },
    { code: 'FINANCE_MANAGER', label: 'Finance Manager' },
    { code: 'UMPIRE', label: 'Umpire / Scorekeeper' },
  ];

  protected readonly inviteForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    roleCode: ['TOURNAMENT_DIRECTOR', [Validators.required]],
  });

  ngOnInit(): void {
    this.columns = [
      { key: 'fullName', label: 'Name' },
      { key: 'email', label: 'Email' },
      { key: 'roleName', label: 'Role', cellTemplate: this.roleCell },
      { key: 'actions', label: 'Actions', cellTemplate: this.actionsCell },
    ];
    this.loadData();
  }

  protected canManageMembers(): boolean {
    return this.auth.user()?.permissions.includes('org.members.manage') ?? false;
  }

  protected loadData(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;

    this.loading.set(true);
    this.tenant.listMembers(orgId).subscribe({
      next: (list) => {
        this.members.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });

    if (this.canManageMembers()) {
      this.tenant.listInvitations(orgId).subscribe({
        next: (list) => this.invitations.set(list),
      });
    }
  }

  protected onRoleChange(member: OrgMemberView, roleCode: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.tenant.updateMemberRole(orgId, member.membershipId, roleCode).subscribe({
      next: () => {
        this.toast.show({ title: 'Role updated', tone: 'success' });
        this.loadData();
      },
      error: (err: HttpErrorResponse) => {
        this.toast.show({ title: err.error?.detail || 'Failed to update role', tone: 'error' });
        this.loadData();
      },
    });
  }

  protected onRemoveMember(member: OrgMemberView): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.tenant.removeMember(orgId, member.membershipId).subscribe({
      next: () => {
        this.toast.show({ title: 'Member removed', tone: 'success' });
        this.loadData();
      },
      error: (err: HttpErrorResponse) => {
        this.toast.show({ title: err.error?.detail || 'Cannot remove member', tone: 'error' });
      },
    });
  }

  protected onInvite(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId || this.inviteForm.invalid) return;
    this.saving.set(true);
    const { email, roleCode } = this.inviteForm.getRawValue();
    this.tenant.createInvitation(orgId, email, roleCode).subscribe({
      next: () => {
        this.saving.set(false);
        this.inviteModalOpen.set(false);
        this.inviteForm.reset({ email: '', roleCode: 'TOURNAMENT_DIRECTOR' });
        this.toast.show({ title: 'Invitation sent', tone: 'success' });
        this.loadData();
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.toast.show({ title: err.error?.detail || 'Invite failed', tone: 'error' });
      },
    });
  }

  protected onRevoke(invitationId: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.tenant.revokeInvitation(orgId, invitationId).subscribe({
      next: () => {
        this.toast.show({ title: 'Invitation revoked', tone: 'info' });
        this.loadData();
      },
    });
  }
}
