import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { switchMap } from 'rxjs';
import { AuthService } from '../auth/auth.service';

export interface SeedingEntryDto {
  registrationId: string;
  displayParticipant: string;
  seedNumber: number | null;
  rankingPoints: number;
}

export interface ParticipantSlotDto {
  slotNumber: number;
  registrationId: string | null;
  displayName: string;
  seedNumber: number | null;
  bye: boolean;
}

export interface DrawMatchDto {
  id: string;
  matchCode: string;
  groupId: string | null;
  roundNumber: number;
  roundName: string;
  matchOrder: number;
  status: string;
  bye: boolean;
  winnerRegistrationId: string | null;
  scoreSummary: string | null;
  nextMatchId: string | null;
  nextTargetSlot: number | null;
  participants: ParticipantSlotDto[];
}

export interface GroupDto {
  id: string;
  groupCode: string;
  name: string;
  advancingTop: number;
  members: string[];
}

export interface DrawViewDto {
  id: string;
  categoryId: string;
  format: string;
  bracketSize: number;
  status: string;
  versionNumber: number;
  algorithmVersion: string;
  inputsHash: string;
  randomSeed: number;
  validationPassed: boolean;
  publishedAt: string | null;
  groups: GroupDto[];
  matches: DrawMatchDto[];
}

@Injectable({ providedIn: 'root' })
export class DrawsApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  listSeedings(orgId: string, tournamentId: string, categoryId: string) {
    return this.http.get<SeedingEntryDto[]>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/seedings`,
    );
  }

  saveSeedings(
    orgId: string,
    tournamentId: string,
    categoryId: string,
    assignments: { registrationId: string; seedNumber: number }[],
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<SeedingEntryDto[]>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/seedings`,
          assignments,
        ),
      ),
    );
  }

  autoSeed(orgId: string, tournamentId: string, categoryId: string, maxSeeds = 8) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<SeedingEntryDto[]>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/seedings/auto?maxSeeds=${maxSeeds}`,
          {},
        ),
      ),
    );
  }

  getDraw(orgId: string, tournamentId: string, categoryId: string) {
    return this.http.get<DrawViewDto>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/draws`,
    );
  }

  generateDraw(
    orgId: string,
    tournamentId: string,
    categoryId: string,
    format: string,
    randomSeed?: number,
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<DrawViewDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/draws/generate`,
          { format, randomSeed },
        ),
      ),
    );
  }

  swapSlots(
    orgId: string,
    tournamentId: string,
    categoryId: string,
    matchAId: string,
    slotA: number,
    matchBId: string,
    slotB: number,
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<DrawViewDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/draws/swap`,
          { matchAId, slotA, matchBId, slotB },
        ),
      ),
    );
  }

  publishDraw(orgId: string, tournamentId: string, categoryId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<DrawViewDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/draws/publish`,
          {},
        ),
      ),
    );
  }
}
