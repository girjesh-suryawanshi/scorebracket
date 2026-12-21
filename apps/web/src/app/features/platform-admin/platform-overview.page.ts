import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PlatformAdminService, PlatformOverviewDto } from '../../core/admin/platform-admin.service';
import { PlatformAdminShellComponent } from './platform-admin-shell.component';

@Component({
  selector: 'app-platform-overview-page',
  standalone: true,
  imports: [CurrencyPipe, RouterLink, PlatformAdminShellComponent],
  template: `
    <app-platform-admin-shell title="Platform Overview">
      <div class="space-y-6">
        <div class="rounded-2xl bg-gradient-to-r from-[#06182F] via-[#0A254B] to-[#0755FF] p-6 text-white shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-[#00DCE5]">Multi-Tenant SaaS Control Plane</p>
            <h1 class="text-2xl font-extrabold mt-1">Global Platform Telemetry</h1>
            <p class="text-xs text-slate-200 mt-1">Monitor tenant health, plan distribution, gross collections, and background queues.</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <a routerLink="/admin/organizations" class="rounded-lg bg-white text-[#06182F] px-3.5 py-2 text-xs font-bold hover:bg-slate-100">
              Manage Organizations
            </a>
            <a routerLink="/admin/plans" class="rounded-lg bg-[#00DCE5] text-[#06182F] px-3.5 py-2 text-xs font-bold hover:opacity-90">
              Plan Catalog
            </a>
          </div>
        </div>

        @if (loading()) {
          <div class="rounded-2xl bg-white border border-[#E2E8F0] p-8 text-center text-sm text-[#64748B]">Loading platform metrics...</div>
        } @else if (overview(); as ov) {
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div class="rounded-2xl bg-white border border-[#E2E8F0] p-5">
              <p class="text-xs font-semibold text-[#64748B]">Organizations</p>
              <p class="text-3xl font-extrabold text-[#0F172A] mt-1">{{ ov.totalOrganizations }}</p>
              <p class="text-xs text-[#64748B] mt-1">{{ ov.activeOrganizations }} active · {{ ov.suspendedOrganizations }} suspended</p>
            </div>
            <div class="rounded-2xl bg-white border border-[#E2E8F0] p-5">
              <p class="text-xs font-semibold text-[#64748B]">Registered Users</p>
              <p class="text-3xl font-extrabold text-[#0F172A] mt-1">{{ ov.totalUsers }}</p>
              <p class="text-xs text-[#64748B] mt-1">{{ ov.totalRegistrations }} tournament entries</p>
            </div>
            <div class="rounded-2xl bg-white border border-[#E2E8F0] p-5">
              <p class="text-xs font-semibold text-[#64748B]">Tournaments</p>
              <p class="text-3xl font-extrabold text-[#0755FF] mt-1">{{ ov.totalTournaments }}</p>
              <p class="text-xs text-[#64748B] mt-1">{{ ov.activeOrPublishedTournaments }} published or live</p>
            </div>
            <div class="rounded-2xl bg-white border border-[#E2E8F0] p-5">
              <p class="text-xs font-semibold text-[#64748B]">Platform GMV (Paid)</p>
              <p class="text-3xl font-extrabold text-[#10B981] mt-1">{{ ov.grossPaidMinor / 100 | currency:'INR':'symbol':'1.0-0' }}</p>
              <p class="text-xs text-[#64748B] mt-1">{{ ov.failedReportJobs }} failed jobs · {{ ov.pendingOutboxEvents }} outbox</p>
            </div>
          </div>

          <section class="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-4">
            <div class="flex items-center justify-between">
              <h2 class="text-base font-bold text-[#0F172A]">Active Subscription Plan Distribution</h2>
              <a routerLink="/admin/plans" class="text-xs font-semibold text-[#0755FF] hover:underline">Edit Plans →</a>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              @for (p of ov.planBreakdown; track p.planCode) {
                <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex items-center justify-between">
                  <div>
                    <p class="text-xs font-mono text-[#64748B]">{{ p.planCode }}</p>
                    <p class="text-sm font-bold text-[#0F172A]">{{ p.planName }}</p>
                  </div>
                  <span class="rounded-full bg-[#EFF6FF] text-[#0755FF] px-3 py-1 text-sm font-extrabold">
                    {{ p.activeSubscribers }}
                  </span>
                </div>
              }
            </div>
          </section>
        }
      </div>
    </app-platform-admin-shell>
  `,
})
export class PlatformOverviewPage implements OnInit {
  private readonly adminService = inject(PlatformAdminService);
  protected readonly loading = signal(true);
  protected readonly overview = signal<PlatformOverviewDto | null>(null);

  ngOnInit(): void {
    this.adminService.getOverview().subscribe({
      next: (data) => {
        this.overview.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
