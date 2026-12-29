import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { switchMap } from 'rxjs';
import { AuthService } from '../auth/auth.service';

export interface CheckInSessionDto {
  id: string;
  organizationId: string;
  tournamentId: string;
  categoryId: string | null;
  categoryName: string | null;
  matchId: string | null;
  matchCode: string | null;
  scopeType: 'TOURNAMENT' | 'CATEGORY' | 'MATCH' | string;
  title: string;
  token: string;
  sharePath: string;
  verificationMode: string;
  active: boolean;
  startsAt: string | null;
  closesAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  scanCount: number;
  createdAt: string;
}

export interface CategoryAttendanceDto {
  categoryId: string;
  categoryName: string;
  discipline: string;
  totalRegistered: number;
  checkedInCount: number;
  notCheckedInCount: number;
  percentage: number;
}

export interface AttendanceEntryDto {
  registrationId: string;
  registrationCode: string;
  categoryId: string;
  categoryName: string;
  participantName: string;
  status: string;
  checkedIn: boolean;
  checkedInAt: string | null;
  checkInMethod: string | null;
  verificationMethod: string | null;
  correctionReason: string | null;
  matchCheckInsCount: number;
}

export interface CheckInDashboardDto {
  tournamentId: string;
  checkInEnabled?: boolean;
  totalRegistered: number;
  totalApproved: number;
  totalCheckedIn: number;
  notCheckedIn: number;
  checkInPercentage: number;
  categoryStats: CategoryAttendanceDto[];
  entries: AttendanceEntryDto[];
}

export interface PublicCheckInContextDto {
  accessible: boolean;
  blockMessage: string | null;
  tournamentName: string;
  venueName: string | null;
  city: string | null;
  scopeType: 'TOURNAMENT' | 'CATEGORY' | 'MATCH' | string;
  sessionTitle: string;
  categoryId: string | null;
  categoryName: string | null;
  matchId: string | null;
  matchCode: string | null;
  matchSummary: string | null;
  verificationMode: string;
  startsAt: string | null;
  closesAt: string | null;
  expiresAt: string | null;
  categories: { id: string; name: string; discipline: string }[];
}

export interface RequestOtpResponse {
  challengeId: string;
  maskedPhone: string;
  expiresAt: string;
  sandboxOtpPreview: string | null;
}

export interface VerifySelfCheckInResponse {
  checkedIn: boolean;
  alreadyCheckedIn: boolean;
  checkedInAt: string;
  registrationCode: string;
  participantName: string;
  categoryName: string;
  scopeType: string;
  matchCode: string | null;
  verificationMethod: string;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class CheckInApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  getDashboard(orgId: string, tournamentId: string, categoryId = '', status = 'ALL', q = '') {
    let params = new HttpParams().set('status', status);
    if (categoryId) params = params.set('categoryId', categoryId);
    if (q.trim()) params = params.set('q', q.trim());
    return this.http.get<CheckInDashboardDto>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/check-ins/dashboard`,
      { params },
    );
  }

  exportAttendanceUrl(orgId: string, tournamentId: string, format: 'csv' | 'xlsx', categoryId = '', status = 'ALL', q = '') {
    const sp = new URLSearchParams({ format, status });
    if (categoryId) sp.set('categoryId', categoryId);
    if (q.trim()) sp.set('q', q.trim());
    return `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/check-ins/export?${sp.toString()}`;
  }

  listSessions(orgId: string, tournamentId: string) {
    return this.http.get<CheckInSessionDto[]>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/check-ins/sessions`,
    );
  }

  createSession(
    orgId: string,
    tournamentId: string,
    payload: {
      scopeType: string;
      categoryId?: string | null;
      matchId?: string | null;
      title?: string;
      verificationMode?: string;
      startsAt?: string | null;
      closesAt?: string | null;
      expiresAt?: string | null;
    },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CheckInSessionDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/check-ins/sessions`,
          payload,
        ),
      ),
    );
  }

  updateSession(
    orgId: string,
    tournamentId: string,
    sessionId: string,
    payload: {
      active?: boolean;
      verificationMode?: string;
      startsAt?: string | null;
      closesAt?: string | null;
      expiresAt?: string | null;
    },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.patch<CheckInSessionDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/check-ins/sessions/${sessionId}`,
          payload,
        ),
      ),
    );
  }

  regenerateSession(orgId: string, tournamentId: string, sessionId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CheckInSessionDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/check-ins/sessions/${sessionId}/regenerate`,
          {},
        ),
      ),
    );
  }

  revokeSession(orgId: string, tournamentId: string, sessionId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<void>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/check-ins/sessions/${sessionId}/revoke`,
          {},
        ),
      ),
    );
  }

  sessionQrUrl(orgId: string, tournamentId: string, sessionId: string, origin: string) {
    return `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/check-ins/sessions/${sessionId}/qr.png?origin=${encodeURIComponent(origin)}`;
  }

  correctAttendance(
    orgId: string,
    tournamentId: string,
    registrationId: string,
    payload: { action: 'CHECK_IN' | 'UNDO_CHECK_IN'; reason: string; matchId?: string | null },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CheckInDashboardDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/check-ins/${registrationId}/correct`,
          payload,
        ),
      ),
    );
  }

  getPublicSession(token: string) {
    return this.http.get<PublicCheckInContextDto>(`/api/v1/public/check-in/${encodeURIComponent(token)}`);
  }

  requestPublicOtp(token: string, payload: { phone?: string; registrationCode?: string; categoryId?: string | null }) {
    return this.http.post<RequestOtpResponse>(`/api/v1/public/check-in/${encodeURIComponent(token)}/otp/request`, payload);
  }

  verifyPublicCheckIn(
    token: string,
    payload: {
      method?: 'REG_CODE_CONTACT' | 'MOBILE_OTP' | 'AUTHENTICATED_ACCOUNT';
      categoryId?: string | null;
      registrationCode?: string;
      contact?: string;
      challengeId?: string;
      otp?: string;
    },
  ) {
    return this.http.post<VerifySelfCheckInResponse>(
      `/api/v1/public/check-in/${encodeURIComponent(token)}/verify`,
      payload,
    );
  }
}
