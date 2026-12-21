import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminAuditEntryDto, PlatformAdminService } from '../../core/admin/platform-admin.service';
import { PlatformAdminShellComponent } from './platform-admin-shell.component';

@Component({
  selector: 'app-platform-audit-page',
  standalone: true,
  imports: [DatePipe, FormsModule, PlatformAdminShellComponent],
  template: `
    <app-platform-admin-shell title="Immutable Audit Logs">
      <div class="space-y-4">
        <div class="rounded-2xl bg-white border border-[#E2E8F0] p-4 flex items-center justify-between gap-4">
          <div class="flex items-center gap-3 flex-1">
            <label for="audit-action-filter" class="sr-only">Filter audit action</label>
            <input
              id="audit-action-filter"
              type="search"
              class="tos-input max-w-xs"
              placeholder="Filter action (e.g., PLATFORM_ORG_SUSPENDED)..."
              [(ngModel)]="actionFilter"
              (ngModelChange)="load()"
            />
          </div>
          <span class="text-xs text-[#64748B]">{{ logs().length }} events</span>
        </div>

        <div class="rounded-2xl bg-white border border-[#E2E8F0] overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] uppercase tracking-wider">
              <tr>
                <th class="px-4 py-3 font-semibold">Timestamp</th>
                <th class="px-4 py-3 font-semibold">Action</th>
                <th class="px-4 py-3 font-semibold">Actor</th>
                <th class="px-4 py-3 font-semibold">Organization</th>
                <th class="px-4 py-3 font-semibold">Resource</th>
                <th class="px-4 py-3 font-semibold">Metadata</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#E2E8F0]">
              @for (entry of logs(); track entry.id) {
                <tr class="hover:bg-[#F8FAFC]">
                  <td class="px-4 py-3 text-[#64748B] whitespace-nowrap">{{ entry.createdAt | date:'short' }}</td>
                  <td class="px-4 py-3 font-mono font-bold text-[#0755FF]">{{ entry.action }}</td>
                  <td class="px-4 py-3 text-[#0F172A]">{{ entry.actorEmail || entry.actorUserId || 'SYSTEM' }}</td>
                  <td class="px-4 py-3 text-[#334155]">{{ entry.organizationName || 'PLATFORM' }}</td>
                  <td class="px-4 py-3 text-[#64748B]">{{ entry.resourceType }} {{ entry.resourceId || '' }}</td>
                  <td class="px-4 py-3 font-mono text-[11px] text-[#64748B] max-w-xs truncate">{{ entry.metadataJson || '—' }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="px-4 py-8 text-center text-[#64748B]">No audit events matched.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </app-platform-admin-shell>
  `,
})
export class PlatformAuditPage implements OnInit {
  private readonly adminService = inject(PlatformAdminService);
  protected readonly logs = signal<AdminAuditEntryDto[]>([]);
  protected actionFilter = '';

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.adminService.listAuditLogs(this.actionFilter).subscribe({ next: (rows) => this.logs.set(rows) });
  }
}
