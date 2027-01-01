import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { switchMap, tap } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { TournamentWorkflowStateService } from './tournament-workflow-state.service';

export interface SportRuleSetDto {
  id: string;
  sportId: string;
  code: string;
  name: string;
  version: number;
  systemRule: boolean;
  rulesJson: string;
}

export interface CategoryRuleDto {
  bestOfGames: number;
  pointsToWin: number;
  capPoints: number;
  winByTwo: boolean;
  seededSlots: number;
  walkoverGraceMinutes: number;
}

export interface CategoryDto extends Record<string, unknown> {
  id: string;
  tournamentId: string;
  code: string;
  name: string;
  discipline: string;
  matchFormat: string;
  gender: string;
  ageGroup: string;
  subcategory: string | null;
  eligibilityRulesJson: string | null;
  customFieldsJson: string | null;
  drawFormat: string;
  maxEntries: number;
  entryFeeMinor: number;
  currency: string;
  status: string;
  sortOrder: number;
  registeredCount: number;
  rules: CategoryRuleDto;
}

export interface StaffMemberDto {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  staffRole: string;
  createdAt: string;
}

export interface StatusHistoryDto {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  reason: string | null;
  changedAt: string;
}

export interface ReadinessDto {
  publishReady: boolean;
  missingItems: string[];
}

export interface TournamentSummaryDto extends Record<string, unknown> {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  level: string;
  tournamentType: string;
  venueName: string | null;
  city: string | null;
  startDate: string | null;
  endDate: string | null;
  status: string;
  currentWizardStep: number;
  categoryCount: number;
  publicTournament: boolean;
  checkInEnabled?: boolean;
  bannerAssetId: string | null;
}

export interface TournamentDetailDto {
  id: string;
  organizationId: string;
  sportId: string;
  ruleSetId: string | null;
  name: string;
  slug: string;
  description: string | null;
  level: string;
  tournamentType: string;
  tagsJson: string | null;
  venueName: string | null;
  city: string | null;
  country: string;
  timezone: string;
  startDate: string | null;
  endDate: string | null;
  registrationOpensAt: string | null;
  registrationClosesAt: string | null;
  maxPlayers: number | null;
  allowWaitlist: boolean;
  publicTournament: boolean;
  checkInEnabled: boolean;
  bannerAssetId: string | null;
  logoAssetId: string | null;
  currentWizardStep: number;
  status: string;
  publishedAt: string | null;
  customFieldsJson: string | null;
  duplicateRule: string;
  defaultDrawFormat: string;
  defaultSeparationMode: string;
  separationConfigJson?: string | null;
  registrationFormTemplate: string | null;
  wizardPreferencesJson: string | null;
  categories: CategoryDto[];
  staff: StaffMemberDto[];
  statusHistory: StatusHistoryDto[];
  readiness: ReadinessDto;
  clubOptions?: string[];
  playerSelfEditEnabled?: boolean;
  playerEditDeadline?: string | null;
}

export interface CreateCategoryPayload {
  code?: string;
  name: string;
  discipline: string;
  matchFormat: string;
  gender: string;
  ageGroup: string;
  subcategory?: string | null;
  eligibilityRulesJson?: string | null;
  customFieldsJson?: string | null;
  drawFormat?: string;
  maxEntries: number;
  entryFeeMinor: number;
  currency?: string;
  status?: string;
}

export interface PublicAccessLinkDto {
  id: string;
  organizationId: string;
  tournamentId: string;
  linkType: 'REGISTRATION' | 'LIVE_SCORING' | string;
  token: string;
  active: boolean;
  startsAt: string | null;
  expiresAt: string | null;
  closesAt: string | null;
  accessCount: number;
  createdAt: string;
  updatedAt: string;
  sharePath: string;
}

export interface UpdatePublicLinkConfigPayload {
  active?: boolean;
  startsAt?: string | null;
  expiresAt?: string | null;
  closesAt?: string | null;
}

export interface DeleteTournamentResponse {
  tournamentId: string;
  mode: 'DELETED' | 'ARCHIVED';
  message: string;
}

export interface CategoryImpactDto {
  categoryId: string;
  categoryName: string;
  activeRegistrations: number;
  totalRegistrations: number;
  drawsCount: number;
  matchesCount: number;
  schedulesCount: number;
  standingsCount: number;
  canHardDelete: boolean;
  recommendation: string;
}

@Injectable({ providedIn: 'root' })
export class TournamentApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly workflowState = inject(TournamentWorkflowStateService);

  listRuleSets() {
    return this.http.get<SportRuleSetDto[]>('/api/v1/public/sports/rule-sets');
  }

  listTournaments(orgId: string, status = '', q = '') {
    let params = new HttpParams();
    if (status) params = params.set('status', status);
    if (q) params = params.set('q', q);
    return this.http.get<TournamentSummaryDto[]>(`/api/v1/organizations/${orgId}/tournaments`, { params });
  }

  createTournament(orgId: string, payload: Record<string, unknown>) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<TournamentDetailDto>(`/api/v1/organizations/${orgId}/tournaments`, payload),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  getTournament(orgId: string, tournamentId: string) {
    return this.http.get<TournamentDetailDto>(`/api/v1/organizations/${orgId}/tournaments/${tournamentId}`);
  }

  updateTournament(orgId: string, tournamentId: string, payload: Record<string, unknown>) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.patch<TournamentDetailDto>(`/api/v1/organizations/${orgId}/tournaments/${tournamentId}`, payload),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  transitionTournament(orgId: string, tournamentId: string, targetStatus: string, reason?: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<TournamentDetailDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/transition`,
          { targetStatus, reason },
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  duplicateTournament(orgId: string, tournamentId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<TournamentDetailDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/duplicate`,
          {},
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  deleteTournament(orgId: string, tournamentId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.delete<DeleteTournamentResponse>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}`,
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  uploadBanner(orgId: string, tournamentId: string, file: File) {
    const fd = new FormData();
    fd.append('file', file);
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<TournamentDetailDto>(`/api/v1/organizations/${orgId}/tournaments/${tournamentId}/banner`, fd),
      ),
    );
  }

  listCategories(orgId: string, tournamentId: string) {
    return this.http.get<CategoryDto[]>(`/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories`);
  }

  createCategory(orgId: string, tournamentId: string, payload: CreateCategoryPayload) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CategoryDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories`,
          payload,
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  updateCategory(orgId: string, tournamentId: string, categoryId: string, payload: CreateCategoryPayload) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.patch<CategoryDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}`,
          payload,
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  updateCategoryRules(orgId: string, tournamentId: string, categoryId: string, rules: CategoryRuleDto) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.patch<CategoryDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/rules`,
          rules,
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  deleteCategory(orgId: string, tournamentId: string, categoryId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.delete<void>(`/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}`),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  getCategoryImpact(orgId: string, tournamentId: string, categoryId: string) {
    return this.http.get<CategoryImpactDto>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/impact`,
    );
  }

  deactivateCategory(orgId: string, tournamentId: string, categoryId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CategoryDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/categories/${categoryId}/deactivate`,
          {},
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  assignStaff(orgId: string, tournamentId: string, userId: string, staffRole: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<StaffMemberDto[]>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/staff`,
          { userId, staffRole },
        ),
      ),
    );
  }

  removeStaff(orgId: string, tournamentId: string, staffId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.delete<void>(`/api/v1/organizations/${orgId}/tournaments/${tournamentId}/staff/${staffId}`),
      ),
    );
  }

  listPublicLinks(orgId: string, tournamentId: string) {
    return this.http.get<PublicAccessLinkDto[]>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/public-links`,
    );
  }

  ensurePublicLink(orgId: string, tournamentId: string, linkType: 'REGISTRATION' | 'LIVE_SCORING') {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<PublicAccessLinkDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/public-links/${linkType}/ensure`,
          {},
        ),
      ),
    );
  }

  regeneratePublicLink(
    orgId: string,
    tournamentId: string,
    linkType: 'REGISTRATION' | 'LIVE_SCORING',
    config?: UpdatePublicLinkConfigPayload,
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<PublicAccessLinkDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/public-links/${linkType}/regenerate`,
          config ?? { active: true },
        ),
      ),
    );
  }

  updatePublicLinkConfig(
    orgId: string,
    tournamentId: string,
    linkType: 'REGISTRATION' | 'LIVE_SCORING',
    config: UpdatePublicLinkConfigPayload,
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.patch<PublicAccessLinkDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/public-links/${linkType}`,
          config,
        ),
      ),
    );
  }

  revokePublicLink(orgId: string, tournamentId: string, linkType: 'REGISTRATION' | 'LIVE_SCORING') {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<void>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/public-links/${linkType}/revoke`,
          {},
        ),
      ),
    );
  }

  getPublicLinkQrUrl(orgId: string, tournamentId: string, linkType: 'REGISTRATION' | 'LIVE_SCORING', origin: string) {
    return `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/public-links/${linkType}/qr.png?origin=${encodeURIComponent(origin)}`;
  }
}
