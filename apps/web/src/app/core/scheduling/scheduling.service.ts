import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { switchMap, tap } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { TournamentWorkflowStateService } from '../tournaments/tournament-workflow-state.service';

export interface VenueDto {
  id: string;
  name: string;
  city: string;
  addressLine: string | null;
  country: string;
  timezone: string;
  facilitiesJson: string | null;
  primary: boolean;
  status: string;
  courtCount: number;
  activeCourtCount: number;
}

export interface CourtDto {
  id: string;
  venueId: string;
  name: string;
  courtNumber: number;
  hallName: string | null;
  courtType: string;
  status: string;
}

export interface CourtBlockDto {
  id: string;
  courtId: string;
  tournamentId: string | null;
  title: string;
  blockType: string;
  blockStart: string;
  blockEnd: string;
}

export interface ScheduledMatchDto {
  matchId: string;
  matchCode: string;
  categoryId: string;
  categoryCode: string;
  categoryName: string;
  discipline: string;
  roundNumber: number;
  roundName: string;
  matchOrder: number;
  matchStatus: string;
  participantSummary: string;
  playerIds: string[];
  dependsOnMatchIds: string[];
  venueId: string | null;
  venueName: string | null;
  courtId: string | null;
  courtName: string | null;
  scheduledStart: string | null;
  scheduledEnd: string | null;
  scheduleStatus: string;
  scheduleVersion: number;
  umpireName: string | null;
}

export interface ScheduleConflictDto {
  conflictType: string;
  severity: string;
  matchId: string;
  matchCode: string;
  relatedMatchId: string | null;
  relatedMatchCode: string | null;
  message: string;
}

export interface ScheduleBoardDto {
  tournamentId: string;
  tournamentName: string;
  timezone: string;
  totalMatches: number;
  scheduledMatches: number;
  unscheduledMatches: number;
  totalVenues: number;
  totalCourts: number;
  publishedVersion: number;
  courts: CourtDto[];
  blocks: CourtBlockDto[];
  matches: ScheduledMatchDto[];
  conflicts: ScheduleConflictDto[];
}

@Injectable({ providedIn: 'root' })
export class SchedulingApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly workflowState = inject(TournamentWorkflowStateService);

  listVenues(orgId: string) {
    return this.http.get<VenueDto[]>(`/api/v1/organizations/${orgId}/venues`);
  }

  getVenue(orgId: string, venueId: string) {
    return this.http.get<VenueDto>(`/api/v1/organizations/${orgId}/venues/${venueId}`);
  }

  createVenue(
    orgId: string,
    payload: { name: string; city: string; addressLine?: string; timezone?: string; primary?: boolean },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() => this.http.post<VenueDto>(`/api/v1/organizations/${orgId}/venues`, payload)),
    );
  }

  listOrgCourts(orgId: string) {
    return this.http.get<CourtDto[]>(`/api/v1/organizations/${orgId}/courts`);
  }

  listVenueCourts(orgId: string, venueId: string) {
    return this.http.get<CourtDto[]>(`/api/v1/organizations/${orgId}/venues/${venueId}/courts`);
  }

  createCourt(
    orgId: string,
    venueId: string,
    payload: { name: string; courtNumber?: number; hallName?: string; courtType?: string },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CourtDto>(`/api/v1/organizations/${orgId}/venues/${venueId}/courts`, payload),
      ),
    );
  }

  updateCourtStatus(orgId: string, courtId: string, status: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.patch<CourtDto>(`/api/v1/organizations/${orgId}/courts/${courtId}/status`, { status }),
      ),
    );
  }

  listBlocks(orgId: string) {
    return this.http.get<CourtBlockDto[]>(`/api/v1/organizations/${orgId}/court-blocks`);
  }

  addBlock(
    orgId: string,
    courtId: string,
    payload: { tournamentId?: string; title: string; blockType: string; blockStart: string; blockEnd: string },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CourtBlockDto>(`/api/v1/organizations/${orgId}/courts/${courtId}/blocks`, payload),
      ),
    );
  }

  getScheduleBoard(orgId: string, tournamentId: string) {
    return this.http.get<ScheduleBoardDto>(`/api/v1/organizations/${orgId}/tournaments/${tournamentId}/schedules`);
  }

  scheduleMatch(
    orgId: string,
    tournamentId: string,
    matchId: string,
    payload: { courtId: string; scheduledStart: string; scheduledEnd: string; restBufferMinutes?: number },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.put<ScheduledMatchDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/schedules/matches/${matchId}`,
          payload,
        ),
      ),
    );
  }

  unscheduleMatch(orgId: string, tournamentId: string, matchId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.delete<void>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/schedules/matches/${matchId}`,
        ),
      ),
    );
  }

  autoSchedule(
    orgId: string,
    tournamentId: string,
    payload: {
      startDate?: string;
      dayStartTime?: string;
      dayEndTime?: string;
      matchDurationMinutes?: number;
      restBufferMinutes?: number;
      rescheduleAll?: boolean;
    },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<ScheduleBoardDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/schedules/auto`,
          payload,
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  publishSchedule(orgId: string, tournamentId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<ScheduleBoardDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/schedules/publish`,
          {},
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  assignUmpire(orgId: string, tournamentId: string, matchId: string, umpireName: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.put<void>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/schedules/matches/${matchId}/umpire`,
          { umpireName },
        ),
      ),
    );
  }
}
