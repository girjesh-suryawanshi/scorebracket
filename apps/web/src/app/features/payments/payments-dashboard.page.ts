import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import type { EChartsCoreOption } from 'echarts/core';
import { AuthService } from '../../core/auth/auth.service';
import { ViewportService } from '../../core/layout/viewport.service';
import {
  PaymentApiService,
  PaymentOrderDto,
  PaymentsDashboardDto,
} from '../../core/payments/payment.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosChartWrapperComponent } from '../../shared/ui/tos-chart-wrapper.component';
import { TosKpiCardComponent } from '../../shared/ui/tos-kpi-card.component';
import { TosModalShellComponent } from '../../shared/ui/tos-modal.component';
import { StatusTone, TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-payments-dashboard-page',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    AdminLayoutComponent,
    TosKpiCardComponent,
    TosStatusBadgeComponent,
    TosChartWrapperComponent,
    TosModalShellComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Payments & Billing"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-7xl mx-auto space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 class="text-2xl font-bold text-[#06182F]">Payments &amp; Financial Management</h1>
            <p class="text-sm text-[#64748B]">Server-verified entry-fee collections, Razorpay HMAC webhook ledger, refunds, and strict domain isolation.</p>
          </div>
          <div class="flex flex-wrap gap-2.5">
            <a [href]="exportCsvUrl()" target="_blank" rel="noopener" class="tos-btn-secondary">Export CSV</a>
            <a routerLink="/app/billing/subscription" class="tos-btn-secondary">SaaS Plan Billing</a>
          </div>
        </div>

        @if (dashboard(); as d) {
          <!-- KPI Strip matching 002-payments-billing-dashboard.png -->
          <section class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <app-tos-kpi-card label="Total Collection" [value]="formatInr(d.totalCollectionMinor)" tone="blue"><span kpiIcon>💳</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Successful" [value]="formatInr(d.successfulMinor)" tone="green"><span kpiIcon>✓</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Pending" [value]="formatInr(d.pendingMinor)" tone="amber"><span kpiIcon>🕒</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Failed" [value]="formatInr(d.failedMinor)" tone="red"><span kpiIcon>✕</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Paid Orders" [value]="d.paidOrdersCount" tone="cyan"><span kpiIcon>🧾</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Success Rate" [value]="d.successRatePercent + '%'" tone="purple"><span kpiIcon>📈</span></app-tos-kpi-card>
          </section>

          <!-- Sub-Tabs -->
          <div class="tos-card p-2 flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap gap-2">
              @for (tab of tabs; track tab.key) {
                <button
                  type="button"
                  class="rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  [class]="activeTab() === tab.key ? 'bg-[#0755FF] text-white' : 'text-[#475569] hover:bg-[#F1F5F9]'"
                  (click)="activeTab.set(tab.key)"
                >
                  {{ tab.label }}
                </button>
              }
            </div>
            <select class="tos-input w-44" [(ngModel)]="domainFilter" (ngModelChange)="loadDashboard()">
              <option value="ALL">All Domains</option>
              <option value="ENTRY_FEE">ENTRY_FEE Only</option>
              <option value="SUBSCRIPTION">SUBSCRIPTION Only</option>
            </select>
          </div>

          <div class="grid gap-5 lg:grid-cols-12 items-start">
            <section class="min-w-0 lg:col-span-8 tos-card p-5 space-y-4">
              @switch (activeTab()) {
                @case ('transactions') {
                  <h2 class="text-base font-bold text-[#0F172A]">Payment Orders &amp; Transactions ({{ d.orders.length }})</h2>
                  @if (viewport.isBelowMd()) {
                    <!-- Mobile Payment Order Cards (< md) -->
                    <div class="divide-y divide-[#F1F5F9]">
                    @if (d.orders.length === 0) {
                      <p class="py-10 text-center text-sm text-[#64748B]">
                        No payment orders created yet. Create a paid tournament registration or collect an entry fee to begin.
                      </p>
                    } @else {
                      @for (o of d.orders; track o.id) {
                        <div class="py-3.5 space-y-2 text-xs">
                          <div class="flex items-start justify-between gap-2">
                            <div class="min-w-0">
                              <p class="font-mono font-bold text-[#0F172A] truncate">{{ o.gatewayOrderId }}</p>
                              <p class="text-[#64748B] truncate">{{ o.payerName || o.referenceType }}</p>
                            </div>
                            <app-tos-status-badge [label]="o.status" [tone]="statusTone(o.status)" />
                          </div>
                          <div class="flex items-center justify-between gap-2">
                            <div class="flex items-center gap-2">
                              <app-tos-status-badge [label]="o.domain" tone="info" />
                              <span class="font-bold text-sm text-[#0F172A] tabular-nums">{{ formatInr(o.amountMinor) }}</span>
                            </div>
                            <div class="flex gap-2">
                              @if (o.status === 'CREATED' || o.status === 'PENDING') {
                                <button type="button" class="tos-btn-primary !min-h-[44px] px-3 text-xs cursor-pointer" (click)="openCheckout(o.id)">
                                  Checkout →
                                </button>
                              }
                              @if (o.status === 'PAID') {
                                <button type="button" class="tos-btn-secondary !min-h-[44px] px-3 text-xs text-[#DC2626] cursor-pointer" (click)="openRefund(o)">
                                  Refund
                                </button>
                              }
                            </div>
                          </div>
                        </div>
                      }
                    }
                    </div>
                  } @else {
                    <!-- Tablet & Desktop Orders Table (>= md) -->
                    <div class="overflow-x-auto">
                      <table class="w-full text-sm text-left">
                      <thead class="text-xs uppercase text-[#64748B] border-b border-[#E2E8F0]">
                        <tr>
                          <th class="py-2.5 pr-3">Order ID</th>
                          <th class="py-2.5 px-2">Domain</th>
                          <th class="py-2.5 px-2">Payer</th>
                          <th class="py-2.5 px-2">Amount</th>
                          <th class="py-2.5 px-2">Status</th>
                          <th class="py-2.5 pl-2 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-[#F1F5F9]">
                        @if (d.orders.length === 0) {
                          <tr>
                            <td colspan="6" class="py-10 text-center text-sm text-[#64748B]">
                              No payment orders created yet. Create a paid tournament registration or collect an entry fee to begin.
                            </td>
                          </tr>
                        } @else {
                          @for (o of d.orders; track o.id) {
                            <tr class="hover:bg-[#F8FAFC]">
                              <td class="py-3 pr-3 font-mono text-xs">{{ o.gatewayOrderId }}</td>
                              <td class="py-3 px-2"><app-tos-status-badge [label]="o.domain" tone="info" /></td>
                              <td class="py-3 px-2 text-xs">{{ o.payerName || o.referenceType }}</td>
                              <td class="py-3 px-2 font-semibold tabular-nums">{{ formatInr(o.amountMinor) }}</td>
                              <td class="py-3 px-2"><app-tos-status-badge [label]="o.status" [tone]="statusTone(o.status)" /></td>
                              <td class="py-3 pl-2 text-right space-x-2">
                                @if (o.status === 'CREATED' || o.status === 'PENDING') {
                                  <button type="button" class="text-xs font-semibold text-[#0755FF] hover:underline cursor-pointer" (click)="openCheckout(o.id)">
                                    Checkout →
                                  </button>
                                }
                                @if (o.status === 'PAID') {
                                  <button type="button" class="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer" (click)="openRefund(o)">
                                    Refund
                                  </button>
                                }
                              </td>
                            </tr>
                          }
                        }
                      </tbody>
                    </table>
                  </div>
                  }
                }

                @case ('refunds') {
                  <h2 class="text-base font-bold text-[#0F172A]">Processed Refunds ({{ d.refunds.length }})</h2>
                  @if (d.refunds.length === 0) {
                    <p class="text-sm text-[#64748B]">No refunds issued yet.</p>
                  } @else {
                    <ul class="divide-y divide-[#E2E8F0] text-sm">
                      @for (r of d.refunds; track r.id) {
                        <li class="py-3 flex items-center justify-between gap-3">
                          <div>
                            <p class="font-semibold text-[#0F172A]">{{ r.reason }}</p>
                            <p class="text-xs font-mono text-[#64748B]">{{ r.gatewayRefundId }} · Order {{ r.paymentOrderId.slice(0, 8) }}</p>
                          </div>
                          <div class="text-right">
                            <p class="font-bold text-[#DC2626] tabular-nums">-{{ formatInr(r.amountMinor) }}</p>
                            <app-tos-status-badge [label]="r.status" tone="success" />
                          </div>
                        </li>
                      }
                    </ul>
                  }
                }

                @case ('ledger') {
                  <h2 class="text-base font-bold text-[#0F172A]">Domain-Isolated Financial Ledger ({{ d.ledgerEntries.length }})</h2>
                  <p class="text-xs text-[#64748B]">ENTRY_FEE and SUBSCRIPTION ledger domains are strictly isolated.</p>
                  <ul class="divide-y divide-[#E2E8F0] text-xs">
                    @for (l of d.ledgerEntries; track l.id) {
                      <li class="py-2.5 flex items-center justify-between gap-3">
                        <div>
                          <p class="font-semibold text-[#0F172A]">{{ l.description }}</p>
                          <p class="text-[#64748B]">{{ l.ledgerDomain }} · {{ l.entryType }}</p>
                        </div>
                        <span class="font-bold tabular-nums" [class]="l.entryType === 'CREDIT_CAPTURE' ? 'text-[#15803D]' : 'text-[#DC2626]'">
                          {{ l.entryType === 'CREDIT_CAPTURE' ? '+' : '-' }}{{ formatInr(l.amountMinor) }}
                        </span>
                      </li>
                    }
                  </ul>
                }
              }
            </section>

            <!-- Right Collection Overview Donut + Domain Separation Summary -->
            <aside class="min-w-0 lg:col-span-4 space-y-4">
              <div class="tos-card p-5 space-y-3">
                <h2 class="text-base font-bold text-[#0F172A]">Collection Overview</h2>
                <app-tos-chart-wrapper [option]="donutOption()" [height]="210" />
              </div>

              <div class="tos-card p-5 space-y-2.5 text-xs">
                <h3 class="text-sm font-bold text-[#0F172A]">Ledger Domain Balances</h3>
                <div class="flex justify-between py-1.5 border-b border-[#F1F5F9]">
                  <span class="text-[#64748B]">ENTRY_FEE Net Collection</span>
                  <span class="font-bold text-[#0F172A] tabular-nums">{{ formatInr(d.entryFeeNetMinor) }}</span>
                </div>
                <div class="flex justify-between py-1.5 border-b border-[#F1F5F9]">
                  <span class="text-[#64748B]">SUBSCRIPTION Net Ledger</span>
                  <span class="font-bold text-[#0F172A] tabular-nums">{{ formatInr(d.subscriptionNetMinor) }}</span>
                </div>
                <div class="flex justify-between py-1.5">
                  <span class="text-[#64748B]">Total Refunded</span>
                  <span class="font-bold text-[#DC2626] tabular-nums">{{ formatInr(d.totalRefundedMinor) }}</span>
                </div>
              </div>
            </aside>
          </div>
        }
      </div>
    </app-admin-layout>

    <app-tos-modal-shell
      [open]="refundTarget() !== null"
      title="Issue Refund"
      subtitle="Capped strictly at original captured payment amount"
      (closed)="refundTarget.set(null)"
    >
      <form [formGroup]="refundForm" (ngSubmit)="submitRefund()" class="space-y-3">
        <div>
          <label for="rf-amt" class="block text-xs font-semibold text-[#334155] mb-1">Refund Amount (INR) *</label>
          <input id="rf-amt" type="number" min="1" class="tos-input" formControlName="amountInr" />
        </div>
        <div>
          <label for="rf-reason" class="block text-xs font-semibold text-[#334155] mb-1">Reason *</label>
          <input id="rf-reason" type="text" class="tos-input" formControlName="reason" placeholder="Player withdrawal before draw" />
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="tos-btn-secondary" (click)="refundTarget.set(null)">Cancel</button>
          <button type="submit" class="tos-btn-primary" [disabled]="refundForm.invalid">Process Refund</button>
        </div>
      </form>
    </app-tos-modal-shell>
  `,
})
export class PaymentsDashboardPage implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly viewport = inject(ViewportService);
  private readonly api = inject(PaymentApiService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly toast = inject(TosToastService);

  protected readonly dashboard = signal<PaymentsDashboardDto | null>(null);
  protected readonly activeTab = signal<'transactions' | 'refunds' | 'ledger'>('transactions');
  protected readonly refundTarget = signal<PaymentOrderDto | null>(null);
  protected domainFilter = 'ALL';

  protected readonly tabs: { key: 'transactions' | 'refunds' | 'ledger'; label: string }[] = [
    { key: 'transactions', label: 'Transactions' },
    { key: 'refunds', label: 'Refunds' },
    { key: 'ledger', label: 'Reconciliation Ledger' },
  ];

  protected readonly refundForm = this.fb.nonNullable.group({
    amountInr: [100, [Validators.required, Validators.min(1)]],
    reason: ['', [Validators.required, Validators.maxLength(255)]],
  });

  protected readonly donutOption = computed<EChartsCoreOption>(() => {
    const d = this.dashboard();
    return {
      tooltip: { trigger: 'item' },
      series: [
        {
          type: 'pie',
          radius: ['52%', '78%'],
          data: [
            { name: 'Successful', value: (d?.successfulMinor ?? 0) / 100, itemStyle: { color: '#10B981' } },
            { name: 'Pending', value: (d?.pendingMinor ?? 0) / 100, itemStyle: { color: '#F59E0B' } },
            { name: 'Failed', value: (d?.failedMinor ?? 0) / 100, itemStyle: { color: '#EF4444' } },
          ],
        },
      ],
    };
  });

  ngOnInit(): void {
    this.loadDashboard();
  }

  protected loadDashboard(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.api.getDashboard(orgId, this.domainFilter).subscribe((d) => this.dashboard.set(d));
  }

  protected exportCsvUrl(): string {
    const orgId = this.auth.activeOrganization()?.id;
    return orgId ? `/api/v1/organizations/${orgId}/payments/export.csv` : '#';
  }

  protected openCheckout(orderId: string): void {
    void this.router.navigate(['/app/checkout', orderId]);
  }

  protected openRefund(order: PaymentOrderDto): void {
    this.refundTarget.set(order);
    this.refundForm.patchValue({ amountInr: Math.max(1, Math.round(order.amountMinor / 100)), reason: '' });
  }

  protected submitRefund(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const target = this.refundTarget();
    if (!orgId || !target || this.refundForm.invalid) return;
    const v = this.refundForm.getRawValue();
    this.api.issueRefund(orgId, target.id, Math.round(v.amountInr * 100), v.reason).subscribe({
      next: () => {
        this.refundTarget.set(null);
        this.toast.show({ title: 'Refund processed cleanly.', tone: 'success' });
        this.loadDashboard();
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Refund failed.', tone: 'error' }),
    });
  }

  protected formatInr(minor: number): string {
    return '₹' + Math.round(minor / 100).toLocaleString('en-IN');
  }

  protected statusTone(status: string): StatusTone {
    if (status === 'PAID') return 'success';
    if (status === 'CREATED' || status === 'PENDING') return 'warning';
    if (status === 'FAILED' || status === 'REFUNDED') return 'danger';
    return 'neutral';
  }
}
