import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { switchMap } from 'rxjs';
import { AuthService } from '../auth/auth.service';

export interface PaymentOrderDto {
  id: string;
  organizationId: string;
  domain: string;
  referenceType: string;
  referenceId: string;
  tournamentId: string | null;
  payerName: string | null;
  payerEmail: string | null;
  amountMinor: number;
  currency: string;
  gatewayProvider: string;
  gatewayOrderId: string;
  status: string;
  paidAt: string | null;
  createdAt: string;
}

export interface RefundDto {
  id: string;
  paymentOrderId: string;
  gatewayRefundId: string | null;
  amountMinor: number;
  reason: string;
  status: string;
  createdAt: string;
}

export interface LedgerEntryDto {
  id: string;
  ledgerDomain: string;
  entryType: string;
  paymentOrderId: string | null;
  amountMinor: number;
  currency: string;
  description: string;
  createdAt: string;
}

export interface PaymentsDashboardDto {
  totalCollectionMinor: number;
  successfulMinor: number;
  pendingMinor: number;
  failedMinor: number;
  totalRefundedMinor: number;
  paidOrdersCount: number;
  successRatePercent: number;
  entryFeeNetMinor: number;
  subscriptionNetMinor: number;
  orders: PaymentOrderDto[];
  refunds: RefundDto[];
  ledgerEntries: LedgerEntryDto[];
}

@Injectable({ providedIn: 'root' })
export class PaymentApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  getDashboard(orgId: string, domain = '') {
    let params = new HttpParams();
    if (domain) params = params.set('domain', domain);
    return this.http.get<PaymentsDashboardDto>(`/api/v1/organizations/${orgId}/payments`, { params });
  }

  getOrder(orgId: string, orderId: string) {
    return this.http.get<PaymentOrderDto>(`/api/v1/organizations/${orgId}/payments/orders/${orderId}`);
  }

  createEntryFeeOrder(orgId: string, registrationId: string, payerName?: string, payerEmail?: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<PaymentOrderDto>(`/api/v1/organizations/${orgId}/payments/entry-fee-orders`, {
          registrationId,
          payerName,
          payerEmail,
        }),
      ),
    );
  }

  signCheckoutDev(orgId: string, orderId: string, gatewayPaymentId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<{ gatewayOrderId: string; gatewayPaymentId: string; signature: string }>(
          `/api/v1/organizations/${orgId}/payments/orders/${orderId}/dev-sign`,
          { gatewayPaymentId },
        ),
      ),
    );
  }

  verifyCheckout(orgId: string, orderId: string, gatewayPaymentId: string, signature: string, paymentMethod = 'UPI') {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<PaymentOrderDto>(`/api/v1/organizations/${orgId}/payments/orders/${orderId}/verify`, {
          gatewayPaymentId,
          signature,
          paymentMethod,
        }),
      ),
    );
  }

  issueRefund(orgId: string, orderId: string, amountMinor: number, reason: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<RefundDto>(`/api/v1/organizations/${orgId}/payments/orders/${orderId}/refund`, {
          amountMinor,
          reason,
        }),
      ),
    );
  }
}
