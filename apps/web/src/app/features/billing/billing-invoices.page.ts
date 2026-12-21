import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { SubscriptionApiService, SubscriptionInvoiceDto } from '../../core/billing/subscription.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TableColumn, TosDataTableComponent } from '../../shared/ui/tos-data-table.component';

@Component({
  selector: 'app-billing-invoices-page',
  standalone: true,
  imports: [RouterLink, AdminLayoutComponent, TosDataTableComponent],
  template: `
    <app-admin-layout
      headerTitle="Subscription Invoices"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-5xl mx-auto space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 class="text-2xl font-bold text-[#06182F]">Subscription Invoices</h1>
            <p class="text-sm text-[#64748B]">SaaS billing history (strictly separate from tournament entry fees).</p>
          </div>
          <a routerLink="/app/billing/subscription" class="tos-btn-secondary">Back to Subscription</a>
        </div>

        <app-tos-data-table
          [columns]="columns"
          [rows]="invoices()"
          [loading]="loading()"
          emptyTitle="No invoices issued"
          emptyDescription="Invoices appear here once a paid subscription plan is selected."
        />
      </div>
    </app-admin-layout>
  `,
})
export class BillingInvoicesPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly subApi = inject(SubscriptionApiService);

  protected readonly invoices = signal<SubscriptionInvoiceDto[]>([]);
  protected readonly loading = signal(true);

  protected readonly columns: TableColumn<SubscriptionInvoiceDto>[] = [
    { key: 'invoiceNumber', label: 'Invoice #' },
    { key: 'currency', label: 'Currency' },
    { key: 'amountMinor', label: 'Amount (Minor Units)', align: 'right' },
    { key: 'status', label: 'Status' },
    { key: 'issuedAt', label: 'Issued At' },
  ];

  ngOnInit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) {
      this.loading.set(false);
      return;
    }
    this.subApi.listInvoices(orgId).subscribe({
      next: (list) => {
        this.invoices.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
