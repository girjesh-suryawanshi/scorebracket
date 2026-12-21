import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { switchMap } from 'rxjs';
import { AuthService } from '../auth/auth.service';

export interface CategoryBreakdownDto {
  code: string;
  name: string;
  registrations: number;
  maxEntries: number;
  matches: number;
  completedMatches: number;
}

export interface RoundBreakdownDto {
  roundName: string;
  matchCount: number;
}

export interface StatusBreakdownDto {
  status: string;
  count: number;
}

export interface TopPlayerStatDto {
  participantName: string;
  matchesPlayed: number;
  matchesWon: number;
  winRatePct: number;
}

export interface AnalyticsDashboardDto {
  organizationId: string;
  tournamentId: string | null;
  scopeTitle: string;
  totalTournaments: number;
  totalRegistrations: number;
  totalMatches: number;
  completedMatches: number;
  completionRatePct: number;
  certificatesIssued: number;
  collectionMinor: number;
  categoryBreakdown: CategoryBreakdownDto[];
  roundBreakdown: RoundBreakdownDto[];
  matchStatusBreakdown: StatusBreakdownDto[];
  topPlayers: TopPlayerStatDto[];
}

export interface ReportJobDto {
  id: string;
  tournamentId: string | null;
  reportType: string;
  format: string;
  status: string;
  fileName: string;
  contentType: string;
  rowCount: number;
  summaryJson: string | null;
  completedAt: string | null;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class AnalyticsReportsApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  getOrgAnalytics(orgId: string, tournamentId?: string) {
    return this.http.get<AnalyticsDashboardDto>(`/api/v1/organizations/${orgId}/analytics`, {
      params: tournamentId ? { tournamentId } : {},
    });
  }

  getTournamentAnalytics(orgId: string, tournamentId: string) {
    return this.http.get<AnalyticsDashboardDto>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/analytics`,
    );
  }

  listReportJobs(orgId: string) {
    return this.http.get<ReportJobDto[]>(`/api/v1/organizations/${orgId}/reports`);
  }

  getReportJob(orgId: string, jobId: string) {
    return this.http.get<ReportJobDto>(`/api/v1/organizations/${orgId}/reports/${jobId}`);
  }

  enqueueReport(orgId: string, payload: { tournamentId?: string | null; reportType: string; format: string }) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() => this.http.post<ReportJobDto>(`/api/v1/organizations/${orgId}/reports`, payload)),
    );
  }
}
