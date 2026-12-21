import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface PlanBreakdownDto {
  planCode: string;
  planName: string;
  activeSubscribers: number;
}

export interface PlatformOverviewDto {
  totalOrganizations: number;
  activeOrganizations: number;
  suspendedOrganizations: number;
  totalUsers: number;
  totalTournaments: number;
  activeOrPublishedTournaments: number;
  totalRegistrations: number;
  grossPaidMinor: number;
  failedReportJobs: number;
  pendingOutboxEvents: number;
  planBreakdown: PlanBreakdownDto[];
}

export interface AdminOrganizationSummaryDto {
  id: string;
  name: string;
  slug: string;
  orgType: string;
  country: string;
  status: string;
  suspendedReason: string | null;
  suspendedAt: string | null;
  createdAt: string;
  planCode: string | null;
  subscriptionStatus: string | null;
  tournamentCount: number;
  registrationCount: number;
}

export interface AdminOrgMemberDto {
  userId: string;
  fullName: string;
  email: string;
  roleCode: string;
  status: string;
  joinedAt: string;
}

export interface AdminOrgTournamentDto {
  id: string;
  name: string;
  slug: string;
  status: string;
  startDate: string;
  registrationCount: number;
}

export interface AdminPlanEntitlementInput {
  key: string;
  limitValue: number | null;
  enabled: boolean;
}

export interface AdminOrgSubscriptionDto {
  subscriptionId: string;
  planId: string;
  planCode: string;
  planName: string;
  planVersion: number;
  contractedPriceMinor: number;
  currency: string;
  status: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  entitlements: AdminPlanEntitlementInput[];
}

export interface AdminTransactionDto {
  id: string;
  organizationId: string;
  organizationName: string;
  domain: string;
  gatewayOrderId: string;
  payerEmail: string | null;
  amountMinor: number;
  currency: string;
  status: string;
  createdAt: string;
}

export interface AdminOrganizationDetailDto {
  summary: AdminOrganizationSummaryDto;
  contactEmail: string | null;
  contactPhone: string | null;
  timezone: string;
  subscription: AdminOrgSubscriptionDto | null;
  members: AdminOrgMemberDto[];
  tournaments: AdminOrgTournamentDto[];
  recentTransactions: AdminTransactionDto[];
}

export interface AdminPlanDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  billingCycle: string;
  priceMinor: number;
  currency: string;
  trialDays: number;
  graceDays: number;
  active: boolean;
  publicPlan: boolean;
  sortOrder: number;
  planVersion: number;
  supersededBy: string | null;
  activeSubscribers: number;
  entitlements: AdminPlanEntitlementInput[];
}

export interface UpdatePlanPayload {
  name: string;
  description: string;
  billingCycle: string;
  priceMinor: number;
  trialDays: number;
  graceDays: number;
  publicPlan: boolean;
  entitlements: AdminPlanEntitlementInput[];
}

export interface AdminAuditEntryDto {
  id: string;
  organizationId: string | null;
  organizationName: string | null;
  actorUserId: string | null;
  actorEmail: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  correlationId: string | null;
  metadataJson: string | null;
  createdAt: string;
}

export interface AdminJobDiagnosticDto {
  id: string;
  jobType: string;
  organizationId: string;
  organizationName: string;
  title: string;
  status: string;
  errorMessage: string | null;
  createdAt: string;
}

export interface PlatformHealthDto {
  databaseStatus: string;
  uptimeSeconds: number;
  heapUsedMb: number;
  heapMaxMb: number;
  totalReportJobs: number;
  failedReportJobs: number;
  pendingOutboxEvents: number;
  jobs: AdminJobDiagnosticDto[];
}

@Injectable({ providedIn: 'root' })
export class PlatformAdminService {
  private readonly http = inject(HttpClient);

  getOverview(): Observable<PlatformOverviewDto> {
    return this.http.get<PlatformOverviewDto>('/api/v1/admin/overview');
  }

  listOrganizations(query = '', status = ''): Observable<AdminOrganizationSummaryDto[]> {
    let params = new HttpParams();
    if (query.trim()) {
      params = params.set('q', query.trim());
    }
    if (status.trim()) {
      params = params.set('status', status.trim());
    }
    return this.http.get<AdminOrganizationSummaryDto[]>('/api/v1/admin/organizations', { params });
  }

  inspectOrganization(orgId: string): Observable<AdminOrganizationDetailDto> {
    return this.http.get<AdminOrganizationDetailDto>(`/api/v1/admin/organizations/${orgId}`);
  }

  suspendOrganization(orgId: string, reason: string): Observable<AdminOrganizationSummaryDto> {
    return this.http.post<AdminOrganizationSummaryDto>(`/api/v1/admin/organizations/${orgId}/suspend`, { reason });
  }

  reactivateOrganization(orgId: string): Observable<AdminOrganizationSummaryDto> {
    return this.http.post<AdminOrganizationSummaryDto>(`/api/v1/admin/organizations/${orgId}/reactivate`, {});
  }

  listPlans(): Observable<AdminPlanDto[]> {
    return this.http.get<AdminPlanDto[]>('/api/v1/admin/plans');
  }

  updatePlan(planId: string, payload: UpdatePlanPayload): Observable<AdminPlanDto> {
    return this.http.put<AdminPlanDto>(`/api/v1/admin/plans/${planId}`, payload);
  }

  listTransactions(): Observable<AdminTransactionDto[]> {
    return this.http.get<AdminTransactionDto[]>('/api/v1/admin/transactions');
  }

  listAuditLogs(action = ''): Observable<AdminAuditEntryDto[]> {
    let params = new HttpParams();
    if (action.trim()) {
      params = params.set('action', action.trim());
    }
    return this.http.get<AdminAuditEntryDto[]>('/api/v1/admin/audit', { params });
  }

  getHealth(): Observable<PlatformHealthDto> {
    return this.http.get<PlatformHealthDto>('/api/v1/admin/health');
  }

  retryJob(jobType: string, jobId: string): Observable<{ status: string }> {
    return this.http.post<{ status: string }>(`/api/v1/admin/health/jobs/${jobType}/${jobId}/retry`, {});
  }

  listCoupons(): Observable<MarketingCouponDto[]> {
    return this.http.get<MarketingCouponDto[]>('/api/v1/admin/coupons');
  }

  createCoupon(payload: CreateCouponPayload): Observable<MarketingCouponDto> {
    return this.http.post<MarketingCouponDto>('/api/v1/admin/coupons', payload);
  }

  toggleCoupon(couponId: string): Observable<MarketingCouponDto> {
    return this.http.post<MarketingCouponDto>(`/api/v1/admin/coupons/${couponId}/toggle`, {});
  }
}

export interface MarketingCouponDto {
  id: string;
  code: string;
  title: string;
  description: string | null;
  scope: string;
  discountType: string;
  discountValue: number;
  maxRedemptions: number | null;
  usedCount: number;
  expiresAt: string | null;
  active: boolean;
  createdAt: string;
}

export interface CreateCouponPayload {
  code?: string | null;
  title: string;
  description?: string | null;
  scope: string;
  discountType: string;
  discountValue: number;
  maxRedemptions?: number | null;
}
