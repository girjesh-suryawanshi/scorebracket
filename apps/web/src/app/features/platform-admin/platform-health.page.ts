import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { PlatformAdminService, PlatformHealthDto } from '../../core/admin/platform-admin.service';
import { TosToastService } from '../../shared/ui/tos-toast.component';
import { PlatformAdminShellComponent } from './platform-admin-shell.component';

@Component({
  selector: 'app-platform-health-page',
  standalone: true,
  imports: [DatePipe, PlatformAdminShellComponent],
  template: `
    <app-platform-admin-shell title="System Health & Background Jobs">
      <div class="space-y-6">
        @if (health(); as h) {
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div class="rounded-2xl bg-white border border-[#E2E8F0] p-5">
              <p class="text-xs font-semibold text-[#64748B]">PostgreSQL Status</p>
              <p class="text-2xl font-extrabold text-emerald-600 mt-1">{{ h.databaseStatus }}</p>
            </div>
            <div class="rounded-2xl bg-white border border-[#E2E8F0] p-5">
              <p class="text-xs font-semibold text-[#64748B]">JVM Heap Usage</p>
              <p class="text-2xl font-extrabold text-[#0F172A] mt-1">{{ h.heapUsedMb }} / {{ h.heapMaxMb }} MB</p>
            </div>
            <div class="rounded-2xl bg-white border border-[#E2E8F0] p-5">
              <p class="text-xs font-semibold text-[#64748B]">Uptime</p>
              <p class="text-2xl font-extrabold text-[#0755FF] mt-1">{{ h.uptimeSeconds }}s</p>
            </div>
            <div class="rounded-2xl bg-white border border-[#E2E8F0] p-5">
              <p class="text-xs font-semibold text-[#64748B]">Queues</p>
              <p class="text-sm font-bold text-[#0F172A] mt-2">{{ h.failedReportJobs }} failed jobs · {{ h.pendingOutboxEvents }} outbox</p>
            </div>
          </div>

          <section class="rounded-2xl bg-white border border-[#E2E8F0] overflow-x-auto">
            <div class="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <h2 class="text-sm font-bold text-[#0F172A]">Report Jobs &amp; Queue Inspector</h2>
              <button type="button" class="tos-btn-secondary text-xs" (click)="load()">Refresh</button>
            </div>
            <table class="w-full text-left text-xs">
              <thead class="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] uppercase tracking-wider">
                <tr>
                  <th class="px-4 py-3 font-semibold">Organization</th>
                  <th class="px-4 py-3 font-semibold">Job</th>
                  <th class="px-4 py-3 font-semibold">Status</th>
                  <th class="px-4 py-3 font-semibold">Created</th>
                  <th class="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#E2E8F0]">
                @for (job of h.jobs; track job.id) {
                  <tr>
                    <td class="px-4 py-3 font-semibold text-[#0F172A]">{{ job.organizationName }}</td>
                    <td class="px-4 py-3">{{ job.title }}</td>
                    <td class="px-4 py-3">
                      <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold">{{ job.status }}</span>
                    </td>
                    <td class="px-4 py-3 text-[#64748B]">{{ job.createdAt | date:'short' }}</td>
                    <td class="px-4 py-3 text-right">
                      @if (job.status === 'FAILED') {
                        <button type="button" class="tos-btn-primary text-xs" (click)="retry(job.jobType, job.id)">Retry</button>
                      } @else {
                        <span class="text-[#64748B]">—</span>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="5" class="px-4 py-8 text-center text-[#64748B]">No background jobs recorded yet.</td>
                  </tr>
                }
              </tbody>
            </table>
          </section>
        }
      </div>
    </app-platform-admin-shell>
  `,
})
export class PlatformHealthPage implements OnInit {
  private readonly adminService = inject(PlatformAdminService);
  private readonly toast = inject(TosToastService);
  protected readonly health = signal<PlatformHealthDto | null>(null);

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.adminService.getHealth().subscribe({ next: (data) => this.health.set(data) });
  }

  protected retry(jobType: string, jobId: string): void {
    this.adminService.retryJob(jobType, jobId).subscribe({
      next: () => {
        this.toast.show({ tone: 'success', title: 'Job requeued.' });
        this.load();
      },
    });
  }
}
