import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { switchMap, tap } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { TournamentWorkflowStateService } from '../tournaments/tournament-workflow-state.service';

export interface ResultMatchRowDto {
  matchId: string;
  matchCode: string;
  roundName: string;
  player1Name: string;
  player2Name: string;
  scoreSummary: string | null;
  winnerRegistrationId: string | null;
  winnerName: string | null;
  status: string;
}

export interface StandingDto {
  registrationId: string;
  participantName: string;
  rankPosition: number;
  awardLabel: string;
  matchesPlayed: number;
  matchesWon: number;
  matchesLost: number;
  gamesWon: number;
  gamesLost: number;
  gameDiff: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
}

export interface CategoryResultsDto {
  categoryId: string;
  categoryCode: string;
  categoryName: string;
  discipline: string;
  drawFormat: string;
  locked: boolean;
  finalizedAt: string | null;
  totalMatches: number;
  completedMatches: number;
  matches: ResultMatchRowDto[];
  standings: StandingDto[];
  plateStandings?: StandingDto[];
}

export interface TournamentResultsDto {
  tournamentId: string;
  tournamentName: string;
  totalCategories: number;
  totalMatches: number;
  completedMatches: number;
  categories: CategoryResultsDto[];
}

export interface CertificatePresetDto {
  templateType: 'WINNER' | 'RUNNER_UP' | 'PARTICIPATION';
  presetKey: string;
  name: string;
  description: string;
  titleText: string;
  subtitleText: string;
  primaryColor: string;
  accentColor: string;
  backgroundStyle: string;
  fontFamily: string;
}

export interface EligibleRecipientDto {
  registrationId: string;
  categoryId: string;
  categoryName: string;
  participantName: string;
  rankPosition: number;
  awardLabel: string;
  suggestedType: 'WINNER' | 'RUNNER_UP' | 'PARTICIPATION';
  existingPhotoAssetId: string | null;
  alreadyIssued: boolean;
}

export interface CertificateTemplateDto {
  id: string;
  name: string;
  templateType: string;
  presetKey?: string;
  orientation?: string;
  backgroundStyle?: string;
  fontFamily?: string;
  fontSizeScale?: string;
  textAlignment?: string;
  titleText: string;
  subtitleText: string;
  primaryColor: string;
  accentColor: string;
  showQr: boolean;
  includePlayerPhoto?: boolean;
  orgLogoAssetId?: string | null;
  tournamentLogoAssetId?: string | null;
  directorLabel: string;
  directorDesignation?: string;
  refereeLabel: string;
  refereeDesignation?: string;
  layoutConfigJson?: string | null;
  status: string;
}

export interface CertificateDto {
  id: string;
  categoryId: string | null;
  registrationId?: string | null;
  templateId?: string | null;
  certificateType?: string;
  verificationCode: string;
  recipientName: string;
  awardTitle: string;
  categoryName: string | null;
  playerPhotoAssetId?: string | null;
  status: string;
  revokedReason: string | null;
  issuedAt: string;
  revokedAt: string | null;
}

export interface CertificatesWorkspaceDto {
  tournamentId: string;
  tournamentName: string;
  organizationName?: string;
  tournamentDateText?: string;
  venueText?: string;
  defaultOrgLogoAssetId?: string | null;
  presets?: CertificatePresetDto[];
  templates: CertificateTemplateDto[];
  eligibleRecipients?: EligibleRecipientDto[];
  certificates: CertificateDto[];
  totalIssued: number;
  revokedCount: number;
}

export interface CertificateVerifyDto {
  valid: boolean;
  status: string;
  verificationCode: string;
  recipientName: string;
  awardTitle: string;
  tournamentName: string;
  categoryName: string | null;
  organizationName: string;
  issuedAt: string;
  revokedReason: string | null;
}

export interface SaveCertificateTemplatePayload {
  id?: string | null;
  name: string;
  templateType: string;
  presetKey?: string;
  orientation?: string;
  backgroundStyle?: string;
  fontFamily?: string;
  fontSizeScale?: string;
  textAlignment?: string;
  titleText: string;
  subtitleText: string;
  primaryColor: string;
  accentColor: string;
  showQr: boolean;
  includePlayerPhoto?: boolean;
  orgLogoAssetId?: string | null;
  tournamentLogoAssetId?: string | null;
  directorLabel?: string;
  directorDesignation?: string;
  refereeLabel?: string;
  refereeDesignation?: string;
  layoutConfigJson?: string | null;
}

@Injectable({ providedIn: 'root' })
export class ResultsCertificatesApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly workflowState = inject(TournamentWorkflowStateService);

  getResults(orgId: string, tournamentId: string) {
    return this.http.get<TournamentResultsDto>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/results`,
    );
  }

  recomputeStandings(orgId: string, tournamentId: string, categoryId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<TournamentResultsDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/results/categories/${categoryId}/recompute`,
          {},
        ),
      ),
    );
  }

  finalizeCategory(orgId: string, tournamentId: string, categoryId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<TournamentResultsDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/results/categories/${categoryId}/finalize`,
          {},
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  unfinalizeCategory(orgId: string, tournamentId: string, categoryId: string, reason: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<TournamentResultsDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/results/categories/${categoryId}/unfinalize`,
          { reason },
        ),
      ),
    );
  }

  getCertificates(orgId: string, tournamentId: string) {
    return this.http.get<CertificatesWorkspaceDto>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/certificates`,
    );
  }

  uploadCertificateAsset(
    orgId: string,
    tournamentId: string,
    kind: 'ORG_LOGO' | 'TOURNAMENT_LOGO' | 'PLAYER_PHOTO',
    file: File,
  ) {
    const fd = new FormData();
    fd.append('file', file);
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<{ assetId: string; filename: string; mimeType: string; byteSize: number }>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/certificates/assets?kind=${kind}`,
          fd,
        ),
      ),
    );
  }

  saveTemplate(orgId: string, tournamentId: string, payload: SaveCertificateTemplatePayload) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CertificateTemplateDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/certificates/templates`,
          payload,
        ),
      ),
    );
  }

  bulkIssue(
    orgId: string,
    tournamentId: string,
    scope: 'PODIUM' | 'PARTICIPANTS' | 'SELECTED',
    templateId?: string,
    extra?: {
      certificateType?: string;
      registrationIds?: string[];
      playerPhotoOverrides?: Record<string, string>;
    },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CertificatesWorkspaceDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/certificates/issue`,
          { scope, templateId, ...extra },
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  regenerateCertificate(
    orgId: string,
    tournamentId: string,
    certId: string,
    payload?: { templateId?: string; playerPhotoAssetId?: string },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CertificatesWorkspaceDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/certificates/${certId}/regenerate`,
          payload ?? {},
        ),
      ),
    );
  }

  revokeCertificate(orgId: string, tournamentId: string, certId: string, reason: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CertificatesWorkspaceDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/certificates/${certId}/revoke`,
          { reason },
        ),
      ),
    );
  }

  verifyPublic(code: string) {
    return this.http.get<CertificateVerifyDto>(`/api/v1/public/certificates/verify/${code}`);
  }

  applyEloForCategory(orgId: string, tournamentId: string, categoryId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<{ categoryId: string; appliedMatches: number }>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/results/categories/${categoryId}/apply-elo`,
          {},
        ),
      ),
    );
  }
}
