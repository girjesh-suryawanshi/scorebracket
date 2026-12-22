import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { switchMap } from 'rxjs';
import { AuthService } from '../auth/auth.service';

export interface TieConfigDto {
  categoryId: string;
  tieFormat: string;
  bestOfRubbers: number;
  rubberTemplates: string[];
}

export interface TieRubberDto {
  id: string;
  rubberOrder: number;
  rubberCode: string;
  rubberType: string;
  team1Lineup: string | null;
  team2Lineup: string | null;
  scoreSummary: string | null;
  winnerSide: number | null;
  status: string;
}

export interface TeamTieDto {
  id: string;
  categoryId: string;
  tieCode: string;
  roundNumber: number;
  roundName: string;
  tieOrder: number;
  team1RegistrationId: string | null;
  team2RegistrationId: string | null;
  team1Name: string;
  team2Name: string;
  team1Score: number;
  team2Score: number;
  winnerRegistrationId: string | null;
  courtId: string | null;
  status: string;
  rubbers: TieRubberDto[];
}

@Injectable({ providedIn: 'root' })
export class TeamTieApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  getConfig(orgId: string, tournamentId: string, categoryId: string) {
    return this.http.get<TieConfigDto>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/team-ties/config`,
    );
  }

  configure(
    orgId: string,
    tournamentId: string,
    categoryId: string,
    payload: { tieFormat: string; bestOfRubbers: number; rubberTemplates: string[] },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.put<TieConfigDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/team-ties/config`,
          payload,
        ),
      ),
    );
  }

  generateTies(orgId: string, tournamentId: string, categoryId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<TeamTieDto[]>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/team-ties/generate`,
          {},
        ),
      ),
    );
  }

  listTies(orgId: string, tournamentId: string, categoryId: string) {
    return this.http.get<TeamTieDto[]>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/team-ties`,
    );
  }

  updateLineup(
    orgId: string,
    tournamentId: string,
    tieId: string,
    items: { rubberId: string; team1Lineup: string; team2Lineup: string }[],
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.put<TeamTieDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/team-ties/${tieId}/lineup`,
          items,
        ),
      ),
    );
  }

  scoreRubber(
    orgId: string,
    tournamentId: string,
    tieId: string,
    rubberId: string,
    winnerSide: number,
    scoreSummary: string,
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<TeamTieDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/team-ties/${tieId}/rubbers/${rubberId}/score`,
          { winnerSide, scoreSummary },
        ),
      ),
    );
  }
}
