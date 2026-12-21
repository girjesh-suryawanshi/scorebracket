import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { switchMap } from 'rxjs';
import { AuthService } from '../auth/auth.service';

export interface PlanEntitlementDto {
  key: string;
  limitValue: number | null;
  enabled: boolean;
}

export interface PlanDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  billingCycle: string;
  priceMinor: number;
  currency: string;
  trialDays: number;
  graceDays: number;
  entitlements: PlanEntitlementDto[];
}

export interface UsageDto {
  metricKey: string;
  currentValue: number;
  limitValue: number | null;
}

export interface SubscriptionSummaryDto {
  id: string;
  organizationId: string;
  status: string;
  plan: PlanDto;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  graceEndsAt: string | null;
  usage: UsageDto[];
}

export interface SubscriptionInvoiceDto extends Record<string, unknown> {
  id: string;
  invoiceNumber: string;
  amountMinor: number;
  currency: string;
  status: string;
  issuedAt: string;
  paidAt: string | null;
}

export interface CouponPreviewDto {
  couponId: string;
  code: string;
  title: string;
  scope: string;
  discountType: string;
  discountValue: number;
  originalAmountMinor: number;
  discountMinor: number;
  finalAmountMinor: number;
}

@Injectable({ providedIn: 'root' })
export class SubscriptionApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  listPublicPlans() {
    return this.http.get<PlanDto[]>('/api/v1/subscriptions/plans');
  }

  getOrganizationSubscription(orgId: string) {
    return this.http.get<SubscriptionSummaryDto>(`/api/v1/organizations/${orgId}/subscription`);
  }

  activateTrial(orgId: string, planCode: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<SubscriptionSummaryDto>(`/api/v1/organizations/${orgId}/subscription/activate-trial`, { planCode }),
      ),
    );
  }

  validateCoupon(orgId: string, planCode: string, couponCode: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CouponPreviewDto>(`/api/v1/organizations/${orgId}/subscription/validate-coupon`, {
          planCode,
          couponCode,
        }),
      ),
    );
  }

  changePlan(orgId: string, planCode: string, couponCode?: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<SubscriptionSummaryDto>(`/api/v1/organizations/${orgId}/subscription/change-plan`, {
          planCode,
          couponCode: couponCode?.trim() || null,
        }),
      ),
    );
  }

  cancelSubscription(orgId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() => this.http.post<SubscriptionSummaryDto>(`/api/v1/organizations/${orgId}/subscription/cancel`, {})),
    );
  }

  listInvoices(orgId: string) {
    return this.http.get<SubscriptionInvoiceDto[]>(`/api/v1/organizations/${orgId}/subscription/invoices`);
  }
}
