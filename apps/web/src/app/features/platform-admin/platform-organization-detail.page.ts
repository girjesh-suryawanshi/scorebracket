import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminOrganizationDetailDto, PlatformAdminService } from '../../core/admin/platform-admin.service';
import { TosToastService } from '../../shared/ui/tos-toast.component';
import { PlatformAdminShellComponent } from './platform-admin-shell.component';

@Component({
  selector: 'app-platform-organization-detail-page',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, FormsModule, RouterLink, PlatformAdminShellComponent],
  template: `
    <app-platform-admin-shell title="Audited Organization Support View">
      <div class="space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <a routerLink="/admin/organizations" class="text-xs font-semibold text-[#0755FF] hover:underline">
            ← Back to Organizations
          </a>
          <span class="rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-semibold text-amber-800">
            Read-Only Support Access Audited
          </span>
        </div>

        @if (detail(); as d) {
          <section class="rounded-2xl bg-white border border-[#E2E8F0] p-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div class="flex items-center gap-3">
                <h1 class="text-xl font-extrabold text-[#0F172A]">{{ d.summary.name }}</h1>
                <span
                  [class]="
                    d.summary.status === 'SUSPENDED'
                      ? 'rounded-full bg-red-100 text-red-700 px-2.5 py-0.5 text-xs font-bold'
                      : 'rounded-full bg-emerald-100 text-emerald-700 px-2.5 py-0.5 text-xs font-bold'
                  "
                >
                  {{ d.summary.status }}
                </span>
              </div>
              <p class="text-xs text-[#64748B] mt-1">
                {{ d.summary.slug }} · {{ d.summary.orgType }} · {{ d.summary.country }} ({{ d.timezone }})
              </p>
              <p class="text-xs text-[#334155] mt-1">
                Contact: {{ d.contactEmail || '—' }} · {{ d.contactPhone || '—' }}
              </p>
              @if (d.summary.suspendedReason) {
                <p class="mt-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                  Suspension Reason: {{ d.summary.suspendedReason }}
                </p>
              }
            </div>

            <div class="flex flex-wrap items-center gap-2">
              @if (d.summary.status === 'SUSPENDED') {
                <button type="button" class="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer" (click)="reactivate()">
                  Reactivate Organization
                </button>
              } @else {
                <label for="detail-suspend-reason" class="sr-only">Suspension reason</label>
                <input id="detail-suspend-reason" type="text" class="tos-input w-64" placeholder="Suspension reason..." [(ngModel)]="suspendReason" />
                <button type="button" class="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer" (click)="suspend()">
                  Suspend
                </button>
              }
            </div>
          </section>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section class="rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-3">
              <h2 class="text-sm font-bold text-[#0F172A]">Contracted Subscription Snapshot</h2>
              @if (d.subscription; as sub) {
                <div class="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2 text-xs">
                  <div class="flex items-center justify-between">
                    <span class="font-bold text-[#0F172A]">{{ sub.planName }} ({{ sub.planCode }} · v{{ sub.planVersion }})</span>
                    <span class="font-extrabold text-[#0755FF]">{{ sub.contractedPriceMinor / 100 | currency:'INR':'symbol':'1.0-0' }}</span>
                  </div>
                  <p class="text-[#64748B]">Status: {{ sub.status }} · Ends {{ sub.currentPeriodEnd | date:'mediumDate' }}</p>
                  <div class="pt-2 border-t border-[#E2E8F0] space-y-1">
                    @for (e of sub.entitlements; track e.key) {
                      <div class="flex justify-between">
                        <span class="font-mono text-[#334155]">{{ e.key }}</span>
                        <span class="font-semibold">{{ e.enabled ? (e.limitValue ?? 'Enabled') : 'Disabled' }}</span>
                      </div>
                    }
                  </div>
                </div>
              } @else {
                <p class="text-xs text-[#64748B]">No active subscription term.</p>
              }
            </section>

            <section class="rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-3">
              <h2 class="text-sm font-bold text-[#0F172A]">Members ({{ d.members.length }})</h2>
              <div class="divide-y divide-[#E2E8F0] text-xs max-h-64 overflow-y-auto">
                @for (m of d.members; track m.userId) {
                  <div class="py-2 flex items-center justify-between gap-2">
                    <div>
                      <p class="font-semibold text-[#0F172A]">{{ m.fullName }}</p>
                      <p class="text-[#64748B]">{{ m.email }}</p>
                    </div>
                    <span class="rounded bg-[#EFF6FF] text-[#0755FF] px-2 py-0.5 text-[10px] font-bold">{{ m.roleCode }}</span>
                  </div>
                }
              </div>
            </section>
          </div>

          <section class="rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-3">
            <h2 class="text-sm font-bold text-[#0F172A]">Tournaments ({{ d.tournaments.length }})</h2>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B]">
                  <tr>
                    <th class="px-3 py-2 font-semibold">Tournament</th>
                    <th class="px-3 py-2 font-semibold">Start Date</th>
                    <th class="px-3 py-2 font-semibold">Status</th>
                    <th class="px-3 py-2 font-semibold">Entries</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#E2E8F0]">
                  @for (t of d.tournaments; track t.id) {
                    <tr>
                      <td class="px-3 py-2 font-semibold text-[#0F172A]">{{ t.name }}</td>
                      <td class="px-3 py-2 text-[#64748B]">{{ t.startDate }}</td>
                      <td class="px-3 py-2">{{ t.status }}</td>
                      <td class="px-3 py-2">{{ t.registrationCount }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }
      </div>
    </app-platform-admin-shell>
  `,
})
export class PlatformOrganizationDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly adminService = inject(PlatformAdminService);
  private readonly toast = inject(TosToastService);

  protected readonly detail = signal<AdminOrganizationDetailDto | null>(null);
  protected suspendReason = '';
  private orgId = '';

  ngOnInit(): void {
    this.orgId = this.route.snapshot.paramMap.get('id') || '';
    if (this.orgId) {
      this.load();
    }
  }

  private load(): void {
    this.adminService.inspectOrganization(this.orgId).subscribe({
      next: (data) => this.detail.set(data),
    });
  }

  protected suspend(): void {
    if (this.suspendReason.trim().length < 5) {
      this.toast.show({ tone: 'error', title: 'Enter a documented suspension reason (min 5 characters).' });
      return;
    }
    this.adminService.suspendOrganization(this.orgId, this.suspendReason).subscribe({
      next: () => {
        this.toast.show({ tone: 'success', title: 'Organization suspended.' });
        this.load();
      },
    });
  }

  protected reactivate(): void {
    this.adminService.reactivateOrganization(this.orgId).subscribe({
      next: () => {
        this.toast.show({ tone: 'success', title: 'Organization reactivated.' });
        this.load();
      },
    });
  }
}
