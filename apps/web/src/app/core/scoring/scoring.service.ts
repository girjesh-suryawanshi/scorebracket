import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { switchMap, tap } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { TournamentWorkflowStateService } from '../tournaments/tournament-workflow-state.service';

export interface GameScoreDto {
  gameNumber: number;
  side1Points: number;
  side2Points: number;
  winnerSlot: number | null;
}

export interface PlayerAvatarDto {
  playerId: string | null;
  fullName: string;
  photoUrl: string | null;
}

export interface ScoringEventDto {
  id: string;
  sequenceNumber: number;
  commandType: string;
  side: number | null;
  gameNumber: number;
  side1Score: number;
  side2Score: number;
  createdAt: string;
}

export interface ScoringSessionDto {
  sessionId: string;
  matchId: string;
  tournamentId: string;
  tournamentSlug: string;
  matchCode: string;
  categoryCode: string;
  categoryName: string;
  roundName: string;
  courtId: string | null;
  courtName: string | null;
  player1Name: string;
  player2Name: string;
  doubles: boolean;
  version: number;
  bestOfGames: number;
  pointsToWin: number;
  capPoints: number;
  winByTwo: boolean;
  intervalAtPoints: number;
  currentGame: number;
  servingSide: number;
  serverMemberIndex: number;
  receiverMemberIndex: number;
  serviceCourtSide: string;
  intervalActive: boolean;
  deuce: boolean;
  gamePoint: boolean;
  shuttlesUsed: number;
  status: string;
  winnerSlot: number | null;
  scoreSummary: string;
  scorerUserId: string | null;
  games: GameScoreDto[];
  recentEvents: ScoringEventDto[];
  side1Players?: PlayerAvatarDto[];
  side2Players?: PlayerAvatarDto[];
}

export interface ReadyMatchDto {
  match_id: string;
  match_code: string;
  category_code: string;
  round_name: string;
  status: string;
  player1Name: string;
  player2Name: string;
  side1Players?: PlayerAvatarDto[];
  side2Players?: PlayerAvatarDto[];
}

export interface LiveOverviewDto {
  tournamentId: string;
  tournamentName: string;
  liveMatches: ScoringSessionDto[];
  readyMatches: ReadyMatchDto[];
}

@Injectable({ providedIn: 'root' })
export class ScoringApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly workflowState = inject(TournamentWorkflowStateService);

  getOverview(orgId: string, tournamentId: string) {
    return this.http.get<LiveOverviewDto>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/scoring`,
    );
  }

  startSession(orgId: string, matchId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<ScoringSessionDto>(
          `/api/v1/organizations/${orgId}/scoring/matches/${matchId}/start`,
          {},
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  getSession(orgId: string, matchId: string) {
    return this.http.get<ScoringSessionDto>(
      `/api/v1/organizations/${orgId}/scoring/matches/${matchId}`,
    );
  }

  getCourtDisplay(orgId: string, courtId: string) {
    return this.http.get<ScoringSessionDto>(
      `/api/v1/organizations/${orgId}/scoring/courts/${courtId}/display`,
    );
  }

  applyCommand(
    orgId: string,
    matchId: string,
    payload: {
      clientEventId: string;
      expectedVersion: number;
      commandType: 'POINT' | 'UNDO' | 'SWAP_SERVER' | 'RESUME_INTERVAL' | 'RETIRE';
      side?: number;
      reason?: string;
    },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<ScoringSessionDto>(
          `/api/v1/organizations/${orgId}/scoring/matches/${matchId}/commands`,
          payload,
        ),
      ),
      tap((session) => {
        if (session.status === 'COMPLETED' || session.winnerSlot != null) {
          this.workflowState.notifyMutation(orgId);
        }
      }),
    );
  }

  adjustShuttleCount(orgId: string, matchId: string, delta: number) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<ScoringSessionDto>(
          `/api/v1/organizations/${orgId}/scoring/matches/${matchId}/shuttle?delta=${delta}`,
          {},
        ),
      ),
    );
  }

  getScoreSheetPdfUrl(orgId: string, matchId: string, mode: 'AUTO' | 'BLANK' | 'COMPLETED' = 'AUTO') {
    return `/api/v1/organizations/${orgId}/scoring/matches/${matchId}/scoresheet.pdf?mode=${mode}`;
  }
}
