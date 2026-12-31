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
  signature1AssetId?: string | null;
  signature2AssetId?: string | null;
  backgroundImageAssetId?: string | null;
  backgroundOpacity?: number;
  orgReusable?: boolean;
  tournamentId?: string | null;
  directorLabel: string;
  directorDesignation?: string;
  refereeLabel: string;
  refereeDesignation?: string;
  layoutConfigJson?: string | null;
  status: string;
}

export interface CertificateLayoutConfig {
  titleFontSize: number;
  subtitleFontSize: number;
  recipientFontSize: number;
  fontWeight: 'BOLD' | 'NORMAL';
  titleColor: string;
  subtitleColor: string;
  recipientColor: string;
  letterSpacing: number;
  lineHeight: number;
  backgroundColor: string;
  backgroundFit: 'COVER' | 'CONTAIN' | 'CENTER';
  borderThickness: number;
  borderColor: string;
  headerYPct: number;
  titleYPct: number;
  subtitleYPct: number;
  recipientYPct: number;
  sig1XPct: number;
  sig1YPct: number;
  sig1Width: number;
  sig1Height: number;
  sig2XPct: number;
  sig2YPct: number;
  sig2Width: number;
  sig2Height: number;
  qrXPct: number;
  qrYPct: number;
  logoSize: number;
  photoWidth: number;
}

export interface RecipientContactDto {
  fullName: string;
  phone: string | null;
  whatsappDigits: string | null;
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
  recipientPhone?: string | null;
  whatsappDigits?: string | null;
  recipientContacts?: RecipientContactDto[];
  shareStatus?: 'NOT_SHARED' | 'WHATSAPP_OPENED' | 'SHARED' | string;
  lastShareChannel?: string | null;
  sharedAt?: string | null;
  shareOpenedAt?: string | null;
  shareCount?: number;
  lastSharedPhone?: string | null;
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
  reusableTemplates?: CertificateTemplateDto[];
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
  signature1AssetId?: string | null;
  signature2AssetId?: string | null;
  backgroundImageAssetId?: string | null;
  backgroundOpacity?: number;
  orgReusable?: boolean;
  clearOrgLogo?: boolean;
  clearTournamentLogo?: boolean;
  clearSignature1?: boolean;
  clearSignature2?: boolean;
  clearBackgroundImage?: boolean;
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
    kind: 'ORG_LOGO' | 'TOURNAMENT_LOGO' | 'PLAYER_PHOTO' | 'SIGNATURE_1' | 'SIGNATURE_2' | 'BACKGROUND_IMAGE',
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

  applyReusableTemplate(orgId: string, tournamentId: string, sourceTemplateId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CertificateTemplateDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/certificates/templates/${sourceTemplateId}/apply`,
          {},
        ),
      ),
    );
  }

  deleteTemplate(orgId: string, tournamentId: string, templateId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.delete<void>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/certificates/templates/${templateId}`,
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

  publicPdfUrl(code: string, download = true): string {
    return `/api/v1/public/certificates/verify/${encodeURIComponent(code)}/pdf?download=${download}`;
  }

  recordShare(
    orgId: string,
    tournamentId: string,
    certId: string,
    payload: { action: 'OPENED' | 'CONFIRMED' | 'RESET'; channel?: 'WHATSAPP_LINK' | 'NATIVE_PDF_SHARE'; phone?: string | null },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CertificatesWorkspaceDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/certificates/${certId}/share`,
          payload,
        ),
      ),
    );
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
