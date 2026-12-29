import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { switchMap, tap } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { TournamentWorkflowStateService } from '../tournaments/tournament-workflow-state.service';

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
  bracketStage: 'MAIN' | 'PLATE' | string;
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

export interface GroupMemberDto {
  registrationId: string;
  displayName: string;
  positionOrder: number;
}

export interface GroupDto {
  id: string;
  groupCode: string;
  name: string;
  advancingTop: number;
  members: string[];
  memberItems?: GroupMemberDto[];
}

export interface DrawRevisionDto {
  id: string;
  revisionNumber: number;
  action: string;
  wasPublished: boolean;
  reason: string | null;
  summary: string | null;
  actorUserId: string | null;
  createdAt: string;
}

export interface IncompleteEntryDto {
  registrationId: string;
  registrationCode: string;
  participantName: string;
  reason: string;
}

export interface DrawReadinessDto {
  categoryId: string;
  categoryName: string;
  discipline: string;
  matchFormat: string;
  defaultDrawFormat: string;
  totalRegistrations: number;
  approvedEligible: number;
  pendingRegistrations: number;
  incompleteDoublesCount: number;
  incompleteEntries: IncompleteEntryDto[];
  recommendedBracketSize: number;
  requiredByes: number;
  seededCount: number;
  hasExistingDraw: boolean;
  existingDrawStatus: string | null;
  safeToRegenerate: boolean;
  readyToGenerate: boolean;
  guidanceMessages: string[];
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
  separationWarnings?: string[];
}

export interface SeparationPreviewDto {
  separationMode: string;
  attributeKey: string | null;
  attributeValueCounts: Record<string, number>;
  previewGroups: { groupCode: string; participants: string[] }[];
  warnings: string[];
}

@Injectable({ providedIn: 'root' })
export class DrawsApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly workflowState = inject(TournamentWorkflowStateService);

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
    separationMode?: string,
    separationFieldKey?: string,
    separationGroupMap?: Record<string, string>,
    groupCount?: number,
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<DrawViewDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/draws/generate`,
          { format, randomSeed, groupCount, separationMode, separationFieldKey, separationGroupMap },
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  previewSeparation(
    orgId: string,
    tournamentId: string,
    categoryId: string,
    payload: {
      format?: string;
      groupCount?: number;
      separationMode?: string;
      separationFieldKey?: string;
      separationGroupMap?: Record<string, string>;
    },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<SeparationPreviewDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/draws/separation-preview`,
          payload,
        ),
      ),
    );
  }

  generatePlateBracket(orgId: string, tournamentId: string, categoryId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<DrawViewDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/draws/generate-plate`,
          {},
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
    confirmPublishedModification = false,
    reason?: string,
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<DrawViewDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/draws/swap`,
          { matchAId, slotA, matchBId, slotB, confirmPublishedModification, reason },
        ),
      ),
    );
  }

  createManualDraw(
    orgId: string,
    tournamentId: string,
    categoryId: string,
    payload: {
      format: string;
      groupCount?: number;
      orderedRegistrationIds?: string[];
      startBlank?: boolean;
      slotCount?: number;
      reason?: string;
    },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<DrawViewDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/draws/manual`,
          payload,
        ),
      ),
    );
  }

  unlockDraw(orgId: string, tournamentId: string, categoryId: string, reason: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<DrawViewDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/draws/unlock`,
          { reason },
        ),
      ),
    );
  }

  assignBye(
    orgId: string,
    tournamentId: string,
    categoryId: string,
    matchId: string,
    slotNumber: number,
    confirmPublishedModification = false,
    reason?: string,
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<DrawViewDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/draws/assign-bye`,
          { matchId, slotNumber, confirmPublishedModification, reason },
        ),
      ),
    );
  }

  addParticipantToSlot(
    orgId: string,
    tournamentId: string,
    categoryId: string,
    matchId: string,
    slotNumber: number,
    registrationId: string,
    confirmPublishedModification = false,
    reason?: string,
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<DrawViewDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/draws/participants/add`,
          { matchId, slotNumber, registrationId, confirmPublishedModification, reason },
        ),
      ),
    );
  }

  removeParticipantFromSlot(
    orgId: string,
    tournamentId: string,
    categoryId: string,
    matchId: string,
    slotNumber: number,
    confirmPublishedModification = false,
    reason?: string,
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<DrawViewDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/draws/participants/remove`,
          { matchId, slotNumber, confirmPublishedModification, reason },
        ),
      ),
    );
  }

  reassignGroupMember(
    orgId: string,
    tournamentId: string,
    categoryId: string,
    registrationId: string,
    targetGroupId: string,
    confirmPublishedModification = false,
    reason?: string,
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<DrawViewDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/draws/groups/reassign`,
          { registrationId, targetGroupId, confirmPublishedModification, reason },
        ),
      ),
    );
  }

  listRevisions(orgId: string, tournamentId: string, categoryId: string) {
    return this.http.get<DrawRevisionDto[]>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/draws/revisions`,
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
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  getReadiness(orgId: string, tournamentId: string, categoryId: string) {
    return this.http.get<DrawReadinessDto>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/draws/readiness`,
    );
  }

  getCategoryDrawPdfUrl(orgId: string, tournamentId: string, categoryId: string, pageSize: 'A4' | 'A3' = 'A4') {
    return `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/draws/pdf?pageSize=${pageSize}`;
  }

  getTournamentDrawPdfUrl(orgId: string, tournamentId: string, pageSize: 'A4' | 'A3' = 'A4') {
    return `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/draws/pdf?pageSize=${pageSize}`;
  }
}
