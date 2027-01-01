import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { switchMap, tap } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { TournamentWorkflowStateService } from '../tournaments/tournament-workflow-state.service';

export interface PlayerDto extends Record<string, unknown> {
  id: string;
  organizationId: string;
  playerCode: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  gender: string;
  dateOfBirth: string | null;
  clubName: string | null;
  city: string | null;
  country: string;
  verificationStatus: string;
  minor: boolean;
  guardianConsentRecorded: boolean;
  guardianName: string | null;
  guardianPhone: string | null;
  playingHand: string;
  baiId: string | null;
  rankingPoints: number;
  photoAssetId?: string | null;
  photoUrl?: string | null;
  customAttributesJson?: string | null;
}

export interface BulkPlayerActionResultDto {
  action: 'VERIFY' | 'REJECT' | string;
  scope: 'SELECTED' | 'ALL_PENDING' | string;
  processed: number;
  succeeded: number;
  skipped: number;
  failed: number;
  failures: { playerId: string; playerCode: string; fullName: string; reason: string }[];
  summary: string;
}

export interface UniqueIdentityRuleConfig {
  enabled: boolean;
  mode: 'LEGACY' | 'SIMPLE' | 'COMPOSITE' | string;
  scope: 'TOURNAMENT' | 'CATEGORY' | 'ORGANIZATION' | string;
  attributeKeys: string[];
  mandatoryOnRegistration: boolean;
  legacyDuplicateRule: string;
}

export interface RestrictedCombinationConfig {
  categoryIdA: string;
  categoryIdB: string;
  reason?: string | null;
}

export interface PerCategoryParticipationRuleConfig {
  sourceCategoryId: string;
  allowedAdditionalCategoryIds: string[];
  restrictedCategoryIds: string[];
  maxAdditionalCategories: number | null;
  allowUnlimited: boolean;
}

export interface ParticipationOverrideRuleConfig {
  id: string;
  label: string;
  gender: 'ANY' | 'FEMALE' | 'MALE' | string;
  minAge: number | null;
  maxAge: number | null;
  matchVeteranCategory: boolean;
  customFieldKey: string | null;
  customFieldValue: string | null;
  maxCategoriesPerPlayer: number | null;
  allowUnlimited: boolean;
  allowedCategoryIds: string[];
}

export interface CategoryExceptionRuleConfig {
  id: string;
  categoryId: string;
  label: string;
  bypassAgeCriteria: boolean;
  exemptFromMaxLimit: boolean;
}

export interface CategoryLimitRuleConfig {
  enabled: boolean;
  maxCategoriesPerPlayer: number | null;
  limitScope: 'TOURNAMENT' | 'CATEGORY_GROUP' | string;
  groupMaxLimits: Record<string, number>;
  eligibleCategoryIds: string[];
  restrictedCombinations: RestrictedCombinationConfig[];
  perCategoryRules?: PerCategoryParticipationRuleConfig[];
  segmentOverrides?: ParticipationOverrideRuleConfig[];
  categoryExceptions?: CategoryExceptionRuleConfig[];
}

export interface EligibilityPreCheckIssue {
  severity: 'ERROR' | 'WARNING' | 'INFO' | string;
  scope: 'PLAYER' | 'PARTNER' | string;
  categoryId: string | null;
  fieldKey: string | null;
  title: string;
  message: string;
}

export interface EligibilityPreCheckResponse {
  eligible: boolean;
  identityRuleActive: boolean;
  identityAttributeKeys: string[];
  identityAttributeLabels: string[];
  identityProvided: boolean;
  appliedRuleLabel: string;
  allowedMaxCategories: number | null;
  unlimitedCategories: boolean;
  existingCategoryCount: number;
  existingCategoryNames: string[];
  selectedNewCategoryCount: number;
  remainingSlots: number | null;
  issues: EligibilityPreCheckIssue[];
  summaryBanner: string;
}

export interface BulkRegistrationActionRequest {
  action: 'APPROVE' | 'REJECT';
  scope: 'SELECTED' | 'ALL_PENDING';
  registrationIds?: string[];
  reason?: string | null;
  categoryIdFilter?: string | null;
}

export interface BulkFailureItemDto {
  registrationId: string;
  registrationCode: string;
  participantName: string;
  reason: string;
}

export interface BulkActionResultDto {
  action: string;
  totalTargeted: number;
  succeeded: number;
  failed: number;
  failures: BulkFailureItemDto[];
  summary: string;
}

export interface IdentifiableAttributeOptionDto {
  key: string;
  label: string;
  source: string;
  customField: boolean;
  requiredInForm: boolean;
}

export interface IdentityConflictDto {
  identityLabel: string;
  affectedRegistrations: string[];
  conflictType: string;
  message: string;
}

export interface CategoryLimitConflictDto {
  playerId: string;
  playerName: string;
  currentCategoryCount: number;
  allowedMax: number;
  registeredCategories: string[];
  message: string;
}

export interface RuleImpactPreviewDto {
  validConfiguration: boolean;
  configErrors: string[];
  hasConflicts: boolean;
  tournamentStatus: string;
  warnings: string[];
  identityConflicts: IdentityConflictDto[];
  categoryLimitConflicts: CategoryLimitConflictDto[];
  previewSummary: string;
}

export interface RuleAuditLogDto {
  id: string;
  ruleDomain: string;
  action: string;
  previousValueJson: string | null;
  newValueJson: string | null;
  conflictCount: number;
  resolutionPolicy: string | null;
  reason: string | null;
  createdAt: string;
}

export interface TournamentRulesOverviewDto {
  tournamentId: string;
  tournamentName: string;
  tournamentStatus: string;
  uniqueIdentityRule: UniqueIdentityRuleConfig;
  categoryLimitRule: CategoryLimitRuleConfig;
  ruleSummaryText: string;
  availableAttributes: IdentifiableAttributeOptionDto[];
  availableCategories: { id: string; name: string; discipline: string; matchFormat: string; status: string }[];
  auditLogs: RuleAuditLogDto[];
}

export interface UpdateTournamentRulesRequest {
  uniqueIdentityRule: UniqueIdentityRuleConfig;
  categoryLimitRule: CategoryLimitRuleConfig;
  confirmApply: boolean;
  resolutionPolicy: 'FUTURE_ONLY' | 'STRICT_VALIDATED' | string;
  reason?: string | null;
}

export interface ImportRowResultDto {
  rowNumber: number;
  fullName: string;
  email: string;
  gender: string;
  clubName: string;
  status: string;
  message: string;
}

export interface ImportPreviewResponse {
  totalRows: number;
  validRows: number;
  errorRows: number;
  rows: ImportRowResultDto[];
}

export interface CsvImportRowDto {
  rowNumber: number;
  teamName: string | null;
  player1Name: string;
  player1Email: string;
  player1Gender: string;
  player2Name: string | null;
  player2Email: string | null;
  player2Gender: string | null;
  clubName: string | null;
  status: string;
  message: string;
}

export interface CsvImportSummaryDto {
  gameFormat: string;
  categoryId: string;
  categoryName: string;
  totalRecords: number;
  validRecords: number;
  invalidRecords: number;
  duplicateRecords: number;
  importedRecords: number;
  skippedRecords: number;
  headers: string[];
  detectedMapping: Record<string, string>;
  rows: CsvImportRowDto[];
  errorReportCsv: string;
}

export interface SubmittedCustomValueDto {
  fieldId: string | null;
  fieldKey: string;
  fieldLabel: string;
  valueText: string | null;
  fileAssetId: string | null;
}

export interface CustomValueInput {
  fieldKey: string;
  valueText?: string | null;
  fileAssetId?: string | null;
}

export type DynamicFieldType = 'TEXT' | 'NUMBER' | 'EMAIL' | 'PHONE' | 'DROPDOWN' | 'RADIO' | 'CHECKBOX' | 'DATE' | 'TEXTAREA' | 'FILE' | 'IMAGE';

export interface DynamicFormFieldDto {
  id: string;
  organizationId: string;
  tournamentId: string;
  categoryId: string | null;
  fieldKey: string;
  label: string;
  fieldType: DynamicFieldType | string;
  placeholder: string | null;
  helpText: string | null;
  required: boolean;
  optionsJson: string | null;
  validationJson: string | null;
  sortOrder: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UpsertFormFieldPayload {
  categoryId?: string | null;
  fieldKey?: string | null;
  label: string;
  fieldType: DynamicFieldType | string;
  placeholder?: string | null;
  helpText?: string | null;
  required: boolean;
  optionsJson?: string | null;
  validationJson?: string | null;
  sortOrder?: number | null;
  active?: boolean;
}

export interface TemplateFieldSpec {
  fieldKey: string;
  label: string;
  fieldType: DynamicFieldType | string;
  placeholder: string | null;
  helpText: string | null;
  required: boolean;
  optionsJson: string | null;
  validationJson: string | null;
}

export interface CoreFieldSummary {
  label: string;
  type: string;
  required: boolean;
  purpose: string;
}

export interface TemplateSuggestionDto {
  templateCode: string;
  title: string;
  description: string;
  level: string;
  tournamentType: string;
  includedIdentityFields: CoreFieldSummary[];
  suggestedFields: TemplateFieldSpec[];
  hasExistingFields: boolean;
  existingFieldCount: number;
}

export interface ApplyTemplateResultDto {
  templateCode: string;
  mode: string;
  addedCount: number;
  preservedCount: number;
  fields: DynamicFormFieldDto[];
}

export interface LibraryFieldDto {
  group: string;
  groupLabel: string;
  fieldKey: string;
  label: string;
  fieldType: DynamicFieldType | string;
  placeholder: string | null;
  helpText: string | null;
  defaultRequired: boolean;
  optionsJson: string | null;
  validationJson: string | null;
  partnerApplicable: boolean;
}

export interface UploadedAssetDto {
  assetId: string;
  filename: string;
  mimeType: string;
  byteSize: number;
}

export interface RegistrationDto extends Record<string, unknown> {
  id: string;
  organizationId: string;
  tournamentId: string;
  categoryId: string;
  categoryName: string;
  discipline: string;
  registrationCode: string;
  entryType: string;
  displayParticipant: string;
  teamName?: string | null;
  player1Id?: string | null;
  player2Id?: string | null;
  player1Name?: string | null;
  player2Name?: string | null;
  playerEmail: string | null;
  playerPhone: string | null;
  teamId: string | null;
  partnershipStatus: string | null;
  status: string;
  paymentStatus: string;
  entryFeeMinor: number;
  currency: string;
  checkedIn: boolean;
  waitlistPosition: number | null;
  reservationExpiresAt: string | null;
  createdAt: string;
  customValues?: SubmittedCustomValueDto[];
  partnerWanted?: boolean;
  partnerNotes?: string | null;
}

export interface WithdrawalRequestDto {
  id: string;
  registrationId: string;
  registrationCode: string;
  participantName: string;
  categoryName: string;
  reason: string | null;
  status: string;
  requestedAt: string;
  reviewedAt: string | null;
}

export interface PlayerStatsDto {
  playerId: string;
  fullName: string;
  eloRating: number;
  matchesPlayed: number;
  matchesWon: number;
  ratingHistory: { matchId: string; matchCode: string; oldElo: number; newElo: number; delta: number; createdAt: string }[];
  headToHead: { opponentPlayerId: string; opponentName: string; wins: number; losses: number; lastScore: string | null }[];
}

@Injectable({ providedIn: 'root' })
export class PlayerRegistrationService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly workflowState = inject(TournamentWorkflowStateService);

  listPlayers(orgId: string, q = '', status = '') {
    let params = new HttpParams();
    if (q) params = params.set('q', q);
    if (status) params = params.set('status', status);
    return this.http.get<PlayerDto[]>(`/api/v1/organizations/${orgId}/players`, { params });
  }

  getPlayer(orgId: string, playerId: string) {
    return this.http.get<PlayerDto>(`/api/v1/organizations/${orgId}/players/${playerId}`);
  }

  createPlayer(orgId: string, payload: Record<string, unknown>) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() => this.http.post<PlayerDto>(`/api/v1/organizations/${orgId}/players`, payload)),
    );
  }

  updatePlayer(orgId: string, playerId: string, payload: Record<string, unknown>, verificationStatus?: string) {
    let params = new HttpParams();
    if (verificationStatus) params = params.set('verificationStatus', verificationStatus);
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.patch<PlayerDto>(`/api/v1/organizations/${orgId}/players/${playerId}`, payload, { params }),
      ),
    );
  }

  verifyPlayer(orgId: string, playerId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() => this.http.post<PlayerDto>(`/api/v1/organizations/${orgId}/players/${playerId}/verify`, {})),
    );
  }

  rejectPlayer(orgId: string, playerId: string, reason?: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<PlayerDto>(`/api/v1/organizations/${orgId}/players/${playerId}/reject`, { reason: reason ?? '' }),
      ),
    );
  }

  bulkPlayerAction(
    orgId: string,
    payload: { action: 'VERIFY' | 'REJECT'; scope: 'SELECTED' | 'ALL_PENDING'; playerIds?: string[]; reason?: string },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<BulkPlayerActionResultDto>(`/api/v1/organizations/${orgId}/players/bulk-action`, payload),
      ),
    );
  }

  deletePlayer(orgId: string, playerId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() => this.http.delete<void>(`/api/v1/organizations/${orgId}/players/${playerId}`)),
    );
  }

  recordConsent(orgId: string, playerId: string, payload: { guardianName: string; guardianPhone?: string; guardianEmail?: string }) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<PlayerDto>(`/api/v1/organizations/${orgId}/players/${playerId}/consent`, payload),
      ),
    );
  }

  uploadPlayerPhoto(orgId: string, playerId: string, file: File) {
    const fd = new FormData();
    fd.append('file', file);
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<PlayerDto>(`/api/v1/organizations/${orgId}/players/${playerId}/photo`, fd),
      ),
    );
  }

  previewCsvImport(orgId: string, file: File) {
    const fd = new FormData();
    fd.append('file', file);
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<ImportPreviewResponse>(`/api/v1/organizations/${orgId}/players/import/preview`, fd),
      ),
    );
  }

  commitCsvImport(orgId: string, file: File) {
    const fd = new FormData();
    fd.append('file', file);
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<ImportPreviewResponse>(`/api/v1/organizations/${orgId}/players/import/commit`, fd),
      ),
    );
  }

  getDirectoryTemplateUrl(orgId: string) {
    return `/api/v1/organizations/${orgId}/players/import/template`;
  }

  getTournamentImportTemplateUrl(orgId: string, tournamentId: string, gameFormat: string) {
    return `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/import/template?gameFormat=${encodeURIComponent(gameFormat)}`;
  }

  previewTournamentCsvImport(
    orgId: string,
    tournamentId: string,
    categoryId: string,
    gameFormat: string,
    file: File,
    mapping?: Record<string, string>,
  ) {
    const fd = new FormData();
    fd.append('categoryId', categoryId);
    if (gameFormat) fd.append('gameFormat', gameFormat);
    if (mapping && Object.keys(mapping).length > 0) {
      fd.append('mappingJson', JSON.stringify(mapping));
    }
    fd.append('file', file);
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CsvImportSummaryDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/import/preview`,
          fd,
        ),
      ),
    );
  }

  commitTournamentCsvImport(
    orgId: string,
    tournamentId: string,
    categoryId: string,
    gameFormat: string,
    file: File,
    mapping?: Record<string, string>,
  ) {
    const fd = new FormData();
    fd.append('categoryId', categoryId);
    if (gameFormat) fd.append('gameFormat', gameFormat);
    if (mapping && Object.keys(mapping).length > 0) {
      fd.append('mappingJson', JSON.stringify(mapping));
    }
    fd.append('file', file);
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<CsvImportSummaryDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/import/commit`,
          fd,
        ),
      ),
    );
  }

  listRegistrations(orgId: string, tournamentId: string, status = '', categoryId = '', q = '') {
    let params = new HttpParams();
    if (status) params = params.set('status', status);
    if (categoryId) params = params.set('categoryId', categoryId);
    if (q.trim()) params = params.set('q', q.trim());
    return this.http.get<RegistrationDto[]>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations`,
      { params },
    );
  }

  createRegistration(
    orgId: string,
    tournamentId: string,
    payload: {
      categoryId: string;
      playerId: string;
      partnerPlayerId?: string | null;
      partnerWanted?: boolean;
      partnerNotes?: string | null;
      autoConfirmPartner?: boolean;
      couponCode?: string | null;
      customValues?: CustomValueInput[];
      teamName?: string | null;
    },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<RegistrationDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations`,
          payload,
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  updateDoublesTeam(
    orgId: string,
    tournamentId: string,
    regId: string,
    payload: { playerId: string; partnerPlayerId: string; teamName?: string | null },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.put<RegistrationDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/${regId}/team`,
          payload,
        ),
      ),
    );
  }

  approveRegistration(orgId: string, tournamentId: string, regId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<RegistrationDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/${regId}/approve`,
          {},
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  rejectRegistration(orgId: string, tournamentId: string, regId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<RegistrationDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/${regId}/reject`,
          {},
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  bulkAction(orgId: string, tournamentId: string, payload: BulkRegistrationActionRequest) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<BulkActionResultDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/bulk-action`,
          payload,
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  withdrawRegistration(orgId: string, tournamentId: string, regId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<RegistrationDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/${regId}/withdraw`,
          {},
        ),
      ),
    );
  }

  confirmPartner(orgId: string, tournamentId: string, regId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<RegistrationDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/${regId}/confirm-partner`,
          {},
        ),
      ),
    );
  }

  checkIn(orgId: string, tournamentId: string, regId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<RegistrationDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/${regId}/check-in`,
          {},
        ),
      ),
    );
  }

  listFormFields(orgId: string, tournamentId: string, categoryId = '', includeInactive = true) {
    let params = new HttpParams().set('includeInactive', String(includeInactive));
    if (categoryId) params = params.set('categoryId', categoryId);
    return this.http.get<DynamicFormFieldDto[]>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/form-fields`,
      { params },
    );
  }

  suggestFormTemplate(orgId: string, tournamentId: string, level?: string, tournamentType?: string) {
    let params = new HttpParams();
    if (level) params = params.set('level', level);
    if (tournamentType) params = params.set('tournamentType', tournamentType);
    return this.http.get<TemplateSuggestionDto>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/form-fields/suggest-template`,
      { params },
    );
  }

  listFormFieldLibrary(orgId: string, tournamentId: string) {
    return this.http.get<LibraryFieldDto[]>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/form-fields/library`,
    );
  }

  applyFormTemplate(
    orgId: string,
    tournamentId: string,
    payload: { level?: string; tournamentType?: string; mode?: 'MERGE' | 'REPLACE' },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<ApplyTemplateResultDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/form-fields/apply-template`,
          payload,
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  createFormField(orgId: string, tournamentId: string, payload: UpsertFormFieldPayload) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<DynamicFormFieldDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/form-fields`,
          payload,
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  updateFormField(orgId: string, tournamentId: string, fieldId: string, payload: UpsertFormFieldPayload) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.put<DynamicFormFieldDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/form-fields/${fieldId}`,
          payload,
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  deleteFormField(orgId: string, tournamentId: string, fieldId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.delete<void>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/form-fields/${fieldId}`,
        ),
      ),
      tap(() => this.workflowState.notifyMutation(orgId)),
    );
  }

  reorderFormFields(orgId: string, tournamentId: string, fieldIds: string[], categoryId?: string | null) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.put<DynamicFormFieldDto[]>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/form-fields/reorder`,
          { categoryId: categoryId ?? null, fieldIds },
        ),
      ),
    );
  }

  uploadRegistrationFile(orgId: string, tournamentId: string, file: File, maxFileMb?: number | null) {
    const fd = new FormData();
    fd.append('file', file);
    let params = new HttpParams();
    if (maxFileMb != null) params = params.set('maxFileMb', String(maxFileMb));
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<UploadedAssetDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/form-fields/upload`,
          fd,
          { params },
        ),
      ),
    );
  }

  getRegistrationFileUrl(orgId: string, tournamentId: string, assetId: string) {
    return `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/files/${assetId}`;
  }

  getExportUrl(orgId: string, tournamentId: string, format: 'xlsx' | 'csv', status = '', categoryId = '', q = '') {
    const sp = new URLSearchParams({ format });
    if (status) sp.set('status', status);
    if (categoryId) sp.set('categoryId', categoryId);
    if (q.trim()) sp.set('q', q.trim());
    return `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/export?${sp.toString()}`;
  }

  checkInByCode(orgId: string, tournamentId: string, registrationCode: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<RegistrationDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/check-in-by-code`,
          { registrationCode },
        ),
      ),
    );
  }

  pairOpenPartners(orgId: string, tournamentId: string, regAId: string, regBId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<RegistrationDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/pair-partners`,
          { regAId, regBId },
        ),
      ),
    );
  }

  listWithdrawalRequests(orgId: string, tournamentId: string) {
    return this.http.get<WithdrawalRequestDto[]>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/withdrawal-requests`,
    );
  }

  reviewWithdrawalRequest(orgId: string, tournamentId: string, requestId: string, approve: boolean) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<WithdrawalRequestDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/withdrawal-requests/${requestId}/review?approve=${approve}`,
          {},
        ),
      ),
    );
  }

  getPlayerStats(orgId: string, playerId: string) {
    return this.http.get<PlayerStatsDto>(`/api/v1/organizations/${orgId}/players/${playerId}/stats`);
  }

  createManualWithPlayer(orgId: string, tournamentId: string, payload: Record<string, unknown>) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<RegistrationDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations/manual-with-player`,
          payload,
        ),
      ),
    );
  }

  getTournamentRulesOverview(orgId: string, tournamentId: string) {
    return this.http.get<TournamentRulesOverviewDto>(
      `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registration-rules`,
    );
  }

  previewTournamentRulesImpact(orgId: string, tournamentId: string, payload: UpdateTournamentRulesRequest) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<RuleImpactPreviewDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registration-rules/preview-impact`,
          payload,
        ),
      ),
    );
  }

  updateTournamentRules(orgId: string, tournamentId: string, payload: UpdateTournamentRulesRequest) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.put<TournamentRulesOverviewDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registration-rules`,
          payload,
        ),
      ),
    );
  }

  resetTournamentRules(
    orgId: string,
    tournamentId: string,
    domain: 'UNIQUE_IDENTITY' | 'CATEGORY_LIMIT' | 'ALL',
    confirmApply: boolean,
    reason?: string,
  ) {
    let params = new HttpParams().set('domain', domain).set('confirmApply', String(confirmApply));
    if (reason) params = params.set('reason', reason);
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.delete<TournamentRulesOverviewDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registration-rules`,
          { params },
        ),
      ),
    );
  }
}
