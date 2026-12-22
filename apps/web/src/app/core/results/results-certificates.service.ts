import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { switchMap } from 'rxjs';
import { AuthService } from '../auth/auth.service';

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

export interface CertificateTemplateDto {
  id: string;
  name: string;
  templateType: string;
  titleText: string;
  subtitleText: string;
  primaryColor: string;
  accentColor: string;
  showQr: boolean;
  directorLabel: string;
  refereeLabel: string;
  status: string;
}

export interface CertificateDto {
  id: string;
  categoryId: string | null;
  verificationCode: string;
  recipientName: string;
  awardTitle: string;
  categoryName: string | null;
  status: string;
  revokedReason: string | null;
  issuedAt: string;
  revokedAt: string | null;
}

export interface CertificatesWorkspaceDto {
  tournamentId: string;
  tournamentName: string;
  templates: CertificateTemplateDto[];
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

@Injectable({ providedIn: 'root' })
export class ResultsCertificatesApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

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

  saveTemplate(
    orgId: string,
    tournamentId: string,
    payload: {
      name: string;
      templateType: string;
      titleText: string;
      subtitleText: string;
      primaryColor: string;
      accentColor: string;
      showQr: boolean;
    },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CertificateTemplateDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/certificates/templates`,
          payload,
        ),
      ),
    );
  }

  bulkIssue(orgId: string, tournamentId: string, scope: 'PODIUM' | 'PARTICIPANTS', templateId?: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CertificatesWorkspaceDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/certificates/issue`,
          { scope, templateId },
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
