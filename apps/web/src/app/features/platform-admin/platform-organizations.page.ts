import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminOrganizationSummaryDto, PlatformAdminService } from '../../core/admin/platform-admin.service';
import { TosModalShellComponent } from '../../shared/ui/tos-modal.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';
import { PlatformAdminShellComponent } from './platform-admin-shell.component';

@Component({
  selector: 'app-platform-organizations-page',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink, PlatformAdminShellComponent, TosModalShellComponent],
  template: `
    <app-platform-admin-shell title="Tenant Organizations">
      <div class="space-y-5">
        <div class="rounded-2xl bg-white border border-[#E2E8F0] p-4 flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-3 flex-1 min-w-60">
            <label for="org-search" class="sr-only">Search organizations</label>
            <input
              id="org-search"
              type="search"
              class="tos-input max-w-xs"
              placeholder="Search name, slug, or country..."
              [(ngModel)]="query"
              (ngModelChange)="load()"
            />
            <label for="org-status" class="sr-only">Filter by status</label>
            <select id="org-status" class="tos-input w-44" [(ngModel)]="statusFilter" (ngModelChange)="load()">
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active Only</option>
              <option value="SUSPENDED">Suspended Only</option>
            </select>
          </div>
          <span class="text-xs font-medium text-[#64748B]">{{ organizations().length }} organizations</span>
        </div>

        <div class="rounded-2xl bg-white border border-[#E2E8F0] overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] uppercase tracking-wider">
              <tr>
                <th class="px-4 py-3 font-semibold">Organization</th>
                <th class="px-4 py-3 font-semibold">Plan</th>
                <th class="px-4 py-3 font-semibold">Usage</th>
                <th class="px-4 py-3 font-semibold">Status</th>
                <th class="px-4 py-3 font-semibold">Created</th>
                <th class="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#E2E8F0]">
              @for (org of organizations(); track org.id) {
                <tr class="hover:bg-[#F8FAFC]">
                  <td class="px-4 py-3">
                    <a [routerLink]="['/admin/organizations', org.id]" class="font-bold text-[#0F172A] hover:text-[#0755FF]">
                      {{ org.name }}
                    </a>
                    <p class="text-[11px] text-[#64748B]">{{ org.slug }} · {{ org.country }}</p>
                  </td>
                  <td class="px-4 py-3">
                    <span class="font-mono font-semibold text-[#0F172A]">{{ org.planCode || 'FREE' }}</span>
                    @if (org.subscriptionStatus) {
                      <span class="ml-1 text-[10px] text-[#64748B]">({{ org.subscriptionStatus }})</span>
                    }
                  </td>
                  <td class="px-4 py-3 text-[#334155]">
                    {{ org.tournamentCount }} tournaments · {{ org.registrationCount }} entries
                  </td>
                  <td class="px-4 py-3">
                    @if (org.status === 'SUSPENDED') {
                      <span class="inline-flex rounded-full bg-red-100 text-red-700 px-2.5 py-0.5 text-[11px] font-bold">
                        SUSPENDED
                      </span>
                      @if (org.suspendedReason) {
                        <p class="text-[11px] text-red-600 mt-0.5 max-w-52 truncate">{{ org.suspendedReason }}</p>
                      }
                    } @else {
                      <span class="inline-flex rounded-full bg-emerald-100 text-emerald-700 px-2.5 py-0.5 text-[11px] font-bold">
                        {{ org.status }}
                      </span>
                    }
                  </td>
                  <td class="px-4 py-3 text-[#64748B]">{{ org.createdAt | date:'mediumDate' }}</td>
                  <td class="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    <a
                      [routerLink]="['/admin/organizations', org.id]"
                      class="inline-flex items-center rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      Inspect
                    </a>
                    @if (org.status === 'SUSPENDED') {
                      <button
                        type="button"
                        class="inline-flex items-center rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                        (click)="reactivate(org)"
                      >
                        Reactivate
                      </button>
                    } @else {
                      <button
                        type="button"
                        class="inline-flex items-center rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                        (click)="openSuspend(org)"
                      >
                        Suspend
                      </button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="px-4 py-8 text-center text-[#64748B]">No organizations matched your filter.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <app-tos-modal-shell
        [open]="!!suspendTarget()"
        title="Suspend Organization"
        [subtitle]="'Document the mandatory compliance or billing reason for suspending ' + (suspendTarget()?.name || '')"
        (closed)="suspendTarget.set(null)"
      >
        <div class="space-y-4">
          <div>
            <label for="suspend-reason" class="block text-xs font-semibold text-[#0F172A] mb-1">Suspension Reason</label>
            <textarea
              id="suspend-reason"
              rows="3"
              class="tos-input"
              [(ngModel)]="suspendReason"
              placeholder="e.g., Chargeback investigation / Terms of Service review"
            ></textarea>
          </div>
          @if (suspendError()) {
            <p class="text-xs font-medium text-red-600" role="alert">{{ suspendError() }}</p>
          }
          <div class="flex justify-end gap-2">
            <button type="button" class="tos-btn-secondary" (click)="suspendTarget.set(null)">Cancel</button>
            <button type="button" class="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer" (click)="confirmSuspend()">
              Confirm Suspension
            </button>
          </div>
        </div>
      </app-tos-modal-shell>
    </app-platform-admin-shell>
  `,
})
export class PlatformOrganizationsPage implements OnInit {
  private readonly adminService = inject(PlatformAdminService);
  private readonly toast = inject(TosToastService);

  protected readonly organizations = signal<AdminOrganizationSummaryDto[]>([]);
  protected readonly suspendTarget = signal<AdminOrganizationSummaryDto | null>(null);
  protected readonly suspendError = signal<string | null>(null);
  protected query = '';
  protected statusFilter = '';
  protected suspendReason = '';

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.adminService.listOrganizations(this.query, this.statusFilter).subscribe({
      next: (rows) => this.organizations.set(rows),
    });
  }

  protected openSuspend(org: AdminOrganizationSummaryDto): void {
    this.suspendTarget.set(org);
    this.suspendReason = '';
    this.suspendError.set(null);
  }

  protected confirmSuspend(): void {
    const target = this.suspendTarget();
    if (!target) {
      return;
    }
    if (this.suspendReason.trim().length < 5) {
      this.suspendError.set('Please enter a reason of at least 5 characters.');
      return;
    }
    this.adminService.suspendOrganization(target.id, this.suspendReason).subscribe({
      next: () => {
        this.toast.show({ tone: 'success', title: `${target.name} suspended and audited.` });
        this.suspendTarget.set(null);
        this.load();
      },
      error: (err) => this.suspendError.set(err.error?.detail || 'Suspension failed.'),
    });
  }

  protected reactivate(org: AdminOrganizationSummaryDto): void {
    this.adminService.reactivateOrganization(org.id).subscribe({
      next: () => {
        this.toast.show({ tone: 'success', title: `${org.name} reactivated.` });
        this.load();
      },
    });
  }
}
