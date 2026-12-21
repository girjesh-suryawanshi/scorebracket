import { isPlatformBrowser } from '@angular/common';
import { Component, computed, inject, OnDestroy, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AnalyticsReportsApiService, ReportJobDto } from '../../core/analytics/analytics-reports.service';
import { AuthService } from '../../core/auth/auth.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';

@Component({
  selector: 'app-report-view-page',
  standalone: true,
  imports: [RouterLink, AdminLayoutComponent, TosStatusBadgeComponent],
  template: `
    <app-admin-layout
      headerTitle="Report View"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      @if (job(); as j) {
        <div class="max-w-4xl mx-auto space-y-5">
          <section class="rounded-2xl bg-gradient-to-r from-[#06182F] via-[#0B2D5B] to-[#0755FF] text-white p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p class="text-xs text-[#00DCE5] font-semibold">Report Artifact · {{ j.format }}</p>
              <h1 class="text-2xl font-bold">{{ j.reportType }}</h1>
            </div>
            <div class="flex gap-2">
              @if (j.status === 'COMPLETED') {
                <a [href]="downloadUrl()" target="_blank" rel="noopener" class="rounded-lg bg-white text-[#06182F] px-4 py-2 text-xs font-bold">
                  ↓ Download {{ j.fileName }}
                </a>
              }
              <a routerLink="/app/analytics" class="rounded-lg bg-white/15 px-3 py-2 text-xs font-semibold">← Analytics</a>
            </div>
          </section>

          <section class="tos-card p-6 space-y-3 text-xs">
            <div class="flex items-center justify-between">
              <span class="font-bold text-sm text-[#0F172A]">Export Status</span>
              <app-tos-status-badge [label]="j.status" [tone]="j.status === 'COMPLETED' ? 'success' : 'warning'" />
            </div>
            <p><span class="font-semibold text-[#64748B]">File Name:</span> {{ j.fileName }}</p>
            <p><span class="font-semibold text-[#64748B]">Data Rows:</span> {{ j.rowCount }}</p>
            <p><span class="font-semibold text-[#64748B]">Summary:</span> <span class="font-mono">{{ j.summaryJson || 'Processing...' }}</span></p>
          </section>
        </div>
      }
    </app-admin-layout>
  `,
})
export class ReportViewPage implements OnInit, OnDestroy {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(AnalyticsReportsApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly platformId = inject(PLATFORM_ID);

  protected readonly job = signal<ReportJobDto | null>(null);
  private timer?: ReturnType<typeof setInterval>;

  protected readonly downloadUrl = computed(() => {
    const orgId = this.auth.activeOrganization()?.id;
    const jid = this.job()?.id;
    return orgId && jid ? `/api/v1/organizations/${orgId}/reports/${jid}/download` : '#';
  });

  ngOnInit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const jid = this.route.snapshot.paramMap.get('jobId');
    if (!orgId || !jid) return;

    this.poll(orgId, jid);
    if (isPlatformBrowser(this.platformId)) {
      this.timer = setInterval(() => this.poll(orgId, jid), 500);
    }
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private poll(orgId: string, jid: string): void {
    this.api.getReportJob(orgId, jid).subscribe((j) => {
      this.job.set(j);
      if ((j.status === 'COMPLETED' || j.status === 'FAILED') && this.timer) {
        clearInterval(this.timer);
        this.timer = undefined;
      }
    });
  }
}
