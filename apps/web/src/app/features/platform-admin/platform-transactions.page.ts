import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { AdminTransactionDto, PlatformAdminService } from '../../core/admin/platform-admin.service';
import { PlatformAdminShellComponent } from './platform-admin-shell.component';

@Component({
  selector: 'app-platform-transactions-page',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, PlatformAdminShellComponent],
  template: `
    <app-platform-admin-shell title="Platform Transactions">
      <div class="rounded-2xl bg-white border border-[#E2E8F0] overflow-x-auto">
        <table class="w-full text-left text-xs">
          <thead class="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] uppercase tracking-wider">
            <tr>
              <th class="px-4 py-3 font-semibold">Organization</th>
              <th class="px-4 py-3 font-semibold">Domain</th>
              <th class="px-4 py-3 font-semibold">Gateway Order</th>
              <th class="px-4 py-3 font-semibold">Payer</th>
              <th class="px-4 py-3 font-semibold">Amount</th>
              <th class="px-4 py-3 font-semibold">Status</th>
              <th class="px-4 py-3 font-semibold">Date</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#E2E8F0]">
            @for (tx of transactions(); track tx.id) {
              <tr class="hover:bg-[#F8FAFC]">
                <td class="px-4 py-3 font-semibold text-[#0F172A]">{{ tx.organizationName }}</td>
                <td class="px-4 py-3">{{ tx.domain }}</td>
                <td class="px-4 py-3 font-mono text-[#334155]">{{ tx.gatewayOrderId }}</td>
                <td class="px-4 py-3 text-[#64748B]">{{ tx.payerEmail || '—' }}</td>
                <td class="px-4 py-3 font-bold text-[#0F172A]">{{ tx.amountMinor / 100 | currency:tx.currency:'symbol':'1.2-2' }}</td>
                <td class="px-4 py-3">
                  <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-[#334155]">{{ tx.status }}</span>
                </td>
                <td class="px-4 py-3 text-[#64748B]">{{ tx.createdAt | date:'short' }}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7" class="px-4 py-8 text-center text-[#64748B]">No platform payment transactions recorded yet.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </app-platform-admin-shell>
  `,
})
export class PlatformTransactionsPage implements OnInit {
  private readonly adminService = inject(PlatformAdminService);
  protected readonly transactions = signal<AdminTransactionDto[]>([]);

  ngOnInit(): void {
    this.adminService.listTransactions().subscribe({ next: (rows) => this.transactions.set(rows) });
  }
}
