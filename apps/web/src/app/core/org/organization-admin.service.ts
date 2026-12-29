import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { switchMap } from 'rxjs';
import { OrganizationDto } from '../auth/auth.models';
import { AuthService } from '../auth/auth.service';
import { SubscriptionSummaryDto } from '../billing/subscription.service';

export interface DashboardKpisDto {
  activeTournaments: number;
  totalRegistrations: number;
  players: number;
  categories: number;
  courts: number;
  venues: number;
  matches: number;
  completedMatches: number;
  liveMatches: number;
  teamMembers: number;
  pendingInvitations: number;
}

export interface DashboardTrendPointDto {
  dateLabel: string;
  events: number;
  registrations: number;
}

export interface AuditLogDto {
  id: string;
  organizationId: string | null;
  actorUserId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  correlationId: string | null;
  metadataJson: string | null;
  createdAt: string;
}

export interface DashboardInsightsDto {
  liveTournaments: number;
  upcomingTournaments: number;
  completedTournaments: number;
  pendingRegistrations: number;
  remainingMatches: number;
  activeCourts: number;
  todaysMatches: number;
}

export interface DashboardTournamentItemDto {
  id: string;
  name: string;
  slug: string;
  status: string;
  level: string;
  tournamentType: string;
  startDate: string | null;
  endDate: string | null;
  categoryCount: number;
  registeredCount: number;
  pendingCount: number;
  checkedInCount: number;
  drawCount: number;
  scheduledCount: number;
  matchesCount: number;
  completedMatchesCount: number;
  liveMatchesCount: number;
  certificatesCount: number;
  formFieldCount?: number;
  checkInEnabled?: boolean;
  completionPercent: number;
  currentStageLabel: string;
  nextActionLabel: string;
  nextActionRoute: string;
}

export interface DashboardLiveMatchDto {
  matchId: string;
  tournamentId: string;
  tournamentName: string;
  matchCode: string;
  categoryName: string;
  courtName: string | null;
  player1Name: string;
  player2Name: string;
  scoreSummary: string | null;
  status: string;
}

export interface DashboardUpcomingMatchDto {
  matchId: string;
  tournamentId: string;
  tournamentName: string;
  matchCode: string;
  categoryName: string;
  courtName: string | null;
  player1Name: string;
  player2Name: string;
  scheduledStart: string | null;
}

export interface DashboardSummaryDto {
  organization: OrganizationDto;
  kpis: DashboardKpisDto;
  subscription: SubscriptionSummaryDto | null;
  unreadNotifications: number;
  activityTrend: DashboardTrendPointDto[];
  recentActivity: AuditLogDto[];
  insights?: DashboardInsightsDto;
  tournaments?: DashboardTournamentItemDto[];
  liveMatchFeed?: DashboardLiveMatchDto[];
  upcomingMatches?: DashboardUpcomingMatchDto[];
}

export interface SearchHitDto {
  type: string;
  id: string;
  title: string;
  subtitle: string | null;
  route: string;
}

export interface NotificationItemDto {
  id: string;
  organizationId: string;
  category: string;
  title: string;
  body: string;
  linkRoute: string | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationFeedDto {
  unreadCount: number;
  items: NotificationItemDto[];
}

export interface OrganizationUpdatePayload {
  name: string;
  orgType: string;
  country: string;
  timezone: string;
  defaultLocale: string;
  contactEmail: string;
  contactPhone: string;
  brandColor: string;
}

@Injectable({ providedIn: 'root' })
export class OrganizationAdminService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  getDashboard(orgId: string) {
    return this.http.get<DashboardSummaryDto>(`/api/v1/organizations/${orgId}/dashboard`);
  }

  getActivity(orgId: string, limit = 20) {
    return this.http.get<AuditLogDto[]>(`/api/v1/organizations/${orgId}/activity`, {
      params: new HttpParams().set('limit', limit),
    });
  }

  searchWorkspace(orgId: string, query: string) {
    return this.http.get<SearchHitDto[]>(`/api/v1/organizations/${orgId}/search`, {
      params: new HttpParams().set('q', query),
    });
  }

  updateOrganization(orgId: string, payload: OrganizationUpdatePayload) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() => this.http.patch<OrganizationDto>(`/api/v1/organizations/${orgId}`, payload)),
    );
  }

  uploadLogo(orgId: string, file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return this.auth.refreshCsrf().pipe(
      switchMap(() => this.http.post<OrganizationDto>(`/api/v1/organizations/${orgId}/logo`, formData)),
    );
  }

  getNotifications(orgId: string) {
    return this.http.get<NotificationFeedDto>(`/api/v1/organizations/${orgId}/notifications`);
  }

  markNotificationRead(orgId: string, notificationId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<NotificationItemDto>(
          `/api/v1/organizations/${orgId}/notifications/${notificationId}/read`,
          {},
        ),
      ),
    );
  }

  markAllNotificationsRead(orgId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<{ updated: number }>(`/api/v1/organizations/${orgId}/notifications/read-all`, {}),
      ),
    );
  }
}
