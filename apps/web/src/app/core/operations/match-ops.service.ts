import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { switchMap } from 'rxjs';
import { AuthService } from '../auth/auth.service';

export interface OpsMatchDto {
  matchId: string;
  matchCode: string;
  categoryCode: string;
  categoryName: string;
  discipline: string;
  roundName: string;
  matchStatus: string;
  opsState: string;
  player1Name: string;
  player2Name: string;
  player1CheckedIn: boolean;
  player2CheckedIn: boolean;
  courtId: string | null;
  courtName: string | null;
  scheduledStart: string | null;
  umpireName: string | null;
  scoreSummary: string | null;
  delayReason: string | null;
  notes: string | null;
  calledAt: string | null;
  warmupStartedAt: string | null;
  liveStartedAt: string | null;
  player1RestEndsAt: string | null;
  player1RestingMatchCode: string | null;
  player2RestEndsAt: string | null;
  player2RestingMatchCode: string | null;
  player1Phone: string | null;
  player2Phone: string | null;
}

export interface CourtOccupancyDto {
  courtId: string;
  courtName: string;
  hallName: string | null;
  courtStatus: string;
  occupyingMatchId: string | null;
  occupyingMatchCode: string | null;
  occupyingState: string;
  participantSummary: string | null;
}

export interface IncidentDto {
  id: string;
  matchId: string;
  matchCode: string;
  incidentType: string;
  severity: string;
  description: string;
  createdAt: string;
}

export interface CommandCenterDto {
  tournamentId: string;
  tournamentName: string;
  totalMatches: number;
  queuedCount: number;
  calledCount: number;
  liveCount: number;
  completedCount: number;
  incidentCount: number;
  courts: CourtOccupancyDto[];
  matches: OpsMatchDto[];
  incidents: IncidentDto[];
}

@Injectable({ providedIn: 'root' })
export class MatchOpsApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  getCommandCenter(orgId: string, tournamentId: string) {
    return this.http.get<CommandCenterDto>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/operations`,
    );
  }

  checkIn(orgId: string, tournamentId: string, matchId: string, player1CheckedIn: boolean, player2CheckedIn: boolean) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CommandCenterDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/operations/matches/${matchId}/check-in`,
          { player1CheckedIn, player2CheckedIn },
        ),
      ),
    );
  }

  callToCourt(orgId: string, tournamentId: string, matchId: string, courtId: string, umpireName?: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CommandCenterDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/operations/matches/${matchId}/call`,
          { courtId, umpireName },
        ),
      ),
    );
  }

  startWarmup(orgId: string, tournamentId: string, matchId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CommandCenterDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/operations/matches/${matchId}/warmup`,
          {},
        ),
      ),
    );
  }

  delayOrReassign(
    orgId: string,
    tournamentId: string,
    matchId: string,
    payload: { newCourtId?: string; delayReason?: string; notes?: string },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CommandCenterDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/operations/matches/${matchId}/reassign`,
          payload,
        ),
      ),
    );
  }

  recordOutcome(
    orgId: string,
    tournamentId: string,
    matchId: string,
    payload: { outcomeType: string; winnerSlot?: number; reason: string },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CommandCenterDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/operations/matches/${matchId}/outcome`,
          payload,
        ),
      ),
    );
  }

  addIncident(
    orgId: string,
    tournamentId: string,
    matchId: string,
    payload: { incidentType: string; severity: string; description: string },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CommandCenterDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/operations/matches/${matchId}/incidents`,
          payload,
        ),
      ),
    );
  }
}
