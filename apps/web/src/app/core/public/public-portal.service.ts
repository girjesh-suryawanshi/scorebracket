import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
  CategoryLimitRuleConfig,
  CustomValueInput,
  DynamicFormFieldDto,
  EligibilityPreCheckResponse,
  UniqueIdentityRuleConfig,
  UploadedAssetDto,
} from '../players/player-registration.service';
import { GameScoreDto, PlayerAvatarDto } from '../scoring/scoring.service';

export interface PublicCategoryDto {
  id: string;
  code: string;
  name: string;
  discipline: string;
  matchFormat: string;
  ageGroup: string;
  subcategory: string | null;
  eligibilityRulesJson: string | null;
  customFieldsJson: string | null;
  drawFormat: string;
  entryFeeMinor: number;
  currency: string;
  maxEntries: number;
  registeredCount: number;
}

export interface PublicTournamentDetailDto {
  slug: string;
  name: string;
  description: string | null;
  organizationName: string;
  level: string;
  venueName: string | null;
  city: string | null;
  country: string;
  timezone: string;
  startDate: string | null;
  endDate: string | null;
  status: string;
  customFieldsJson: string | null;
  duplicateRule: string;
  registrationOpensAt: string | null;
  registrationClosesAt: string | null;
  categories: PublicCategoryDto[];
  formFields: DynamicFormFieldDto[];
  uniqueIdentityRule?: UniqueIdentityRuleConfig;
  categoryLimitRule?: CategoryLimitRuleConfig;
  ruleSummaryText?: string;
  checkInEnabled?: boolean;
  clubOptions?: string[];
}

export interface PublicTournamentSummaryDto {
  slug: string;
  name: string;
  organizationName: string;
  level: string;
  venueName: string | null;
  city: string | null;
  startDate: string | null;
  endDate: string | null;
  status: string;
  sportCode?: string;
  tournamentType?: string;
  description?: string | null;
  categoryNames?: string[];
  categoryCount?: number;
  registeredCount?: number;
  showParticipantCount?: boolean;
  registrationOpen?: boolean;
  liveMatchCount?: number;
  winnersSummary?: string[];
}

export interface PublicMatchDto {
  matchId: string;
  matchCode: string;
  categoryCode: string;
  categoryName: string;
  roundNumber: number;
  roundName: string;
  player1Name: string;
  player2Name: string;
  status: string;
  scoreSummary: string | null;
  courtName: string | null;
  scheduledStart: string | null;
}

export interface PublicLiveMatchDto {
  matchId: string;
  matchCode: string;
  categoryName: string;
  discipline?: string;
  doubles?: boolean;
  roundName: string;
  courtName: string | null;
  player1Name: string;
  player2Name: string;
  winnerName?: string | null;
  currentGame: number;
  side1Points: number;
  side2Points: number;
  servingSide?: number;
  shuttlesUsed?: number;
  scoreSummary: string | null;
  status: string;
  games?: GameScoreDto[];
  side1Players?: PlayerAvatarDto[];
  side2Players?: PlayerAvatarDto[];
}

export interface PublicRankingDto {
  playerId: string;
  playerName: string;
  clubName: string | null;
  city: string | null;
  organizationName: string;
  eloRating: number;
  matchesPlayed: number;
  matchesWon: number;
}

export interface PublicStandingDto {
  categoryCode: string;
  categoryName: string;
  rankPosition: number;
  awardLabel: string;
  participantName: string;
  matchesWon: number;
  matchesLost: number;
}

export interface PublicRegistrationRequestPayload {
  categoryId: string;
  fullName: string;
  email: string;
  phone?: string;
  gender: string;
  dateOfBirth?: string | null;
  clubName?: string;
  guardianName?: string;
  guardianPhone?: string;
  partnerFullName?: string;
  partnerEmail?: string;
  partnerPhone?: string;
  partnerGender?: string;
  partnerDateOfBirth?: string | null;
  couponCode?: string;
  customValues?: CustomValueInput[];
  partnerWanted?: boolean;
  partnerNotes?: string;
  teamName?: string;
  partnerCustomValues?: CustomValueInput[];
  partnerClubName?: string;
}

export interface CategoryPartnerEntryPayload {
  categoryId: string;
  partnerFullName?: string;
  partnerEmail?: string;
  partnerPhone?: string;
  partnerGender?: string;
  partnerDateOfBirth?: string | null;
  partnerWanted?: boolean;
  partnerNotes?: string;
  teamName?: string;
  customValues?: CustomValueInput[];
  partnerCustomValues?: CustomValueInput[];
  partnerClubName?: string;
}

export interface MultiCategoryPublicRegistrationPayload {
  fullName: string;
  email: string;
  phone?: string;
  gender: string;
  dateOfBirth?: string | null;
  clubName?: string;
  guardianName?: string;
  guardianPhone?: string;
  couponCode?: string;
  customValues?: CustomValueInput[];
  categoryEntries: CategoryPartnerEntryPayload[];
}

export interface MultiCategoryRegistrationItem {
  categoryId: string;
  categoryName: string;
  registrationCode: string;
  status: string;
  paymentStatus: string;
  paymentOrderId: string | null;
  gatewayOrderId: string | null;
  amountMinor: number;
  currency: string;
}

export interface MultiCategoryRegistrationResponse {
  primaryRegistrationCode: string;
  totalAmountMinor: number;
  currency: string;
  registrations: MultiCategoryRegistrationItem[];
}

export interface PublicRegistrationResponse {
  registrationCode: string;
  status: string;
  paymentStatus: string;
  paymentOrderId: string | null;
  gatewayOrderId: string | null;
  amountMinor: number;
  currency: string;
}

export interface PublicPortalLookupDto {
  tournamentSlug: string;
  tournamentName: string;
  categoryName: string;
  registrationCode: string;
  participantName: string;
  status: string;
  paymentStatus: string;
  matches: PublicMatchDto[];
  certificateCodes: string[];
}

export interface PlayerOtpRequestResponse {
  sent: boolean;
  maskedEmail: string;
  expiresInSeconds: number;
  devOtpPreview: string | null;
}

export interface PlayerOtpVerifyResponse {
  portalToken: string;
  email: string;
  expiresAt: string;
}

export interface PlayerHubProfileDto {
  fullName: string;
  email: string;
  phone: string | null;
  gender: string;
  dateOfBirth: string | null;
  clubName: string | null;
  city: string | null;
  eloRating: number;
  matchesPlayed: number;
  matchesWon: number;
}

export interface PlayerHubRegistrationPlayerDto {
  playerId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  gender: string;
  dateOfBirth: string | null;
  clubName: string | null;
}

export interface PlayerHubRegistrationDto {
  registrationId: string;
  registrationCode: string;
  organizationId: string;
  tournamentId: string;
  tournamentSlug: string;
  tournamentName: string;
  tournamentStatus: string;
  categoryId: string;
  categoryName: string;
  matchFormat: string;
  discipline: string;
  status: string;
  paymentStatus: string;
  isPrimaryRegistrant: boolean;
  partnerWanted: boolean;
  partnerNotes: string | null;
  playerSelfEditEnabled: boolean;
  editDeadline: string | null;
  drawPublished: boolean;
  canEdit: boolean;
  canEditPartner: boolean;
  editBlockedReason: string | null;
  createdAt: string;
  player: PlayerHubRegistrationPlayerDto | null;
  partner: PlayerHubRegistrationPlayerDto | null;
  clubOptions: string[];
  formFields: DynamicFormFieldDto[];
  customValues: CustomValueInput[];
  partnerCustomValues: CustomValueInput[];
}

export interface PlayerHubMatchHistoryDto {
  matchId: string;
  tournamentName: string;
  tournamentSlug: string;
  categoryName: string;
  roundName: string;
  player1Name: string;
  player2Name: string;
  scoreSummary: string | null;
  status: string;
  courtName: string | null;
  scheduledStart: string | null;
  won: boolean;
}

export interface PlayerHubCertificateDto {
  certificateId: string;
  verificationCode: string;
  tournamentName: string;
  categoryName: string;
  awardTitle: string;
  recipientName: string;
  issuedAt: string;
}

export interface PlayerHubResponse {
  profile: PlayerHubProfileDto;
  registrations: PlayerHubRegistrationDto[];
  matches: PlayerHubMatchHistoryDto[];
  certificates: PlayerHubCertificateDto[];
}

export interface PlayerSelfEditPayload {
  fullName: string;
  phone: string;
  gender: string;
  dateOfBirth: string | null;
  clubName?: string;
  partnerWanted?: boolean;
  partnerNotes?: string;
  partnerFullName?: string;
  partnerEmail?: string;
  partnerPhone?: string;
  partnerGender?: string;
  partnerDateOfBirth?: string | null;
  partnerClubName?: string;
  customValues?: CustomValueInput[];
  partnerCustomValues?: CustomValueInput[];
}

export interface TokenizedRegistrationPortalDto {
  accessible: boolean;
  blockCode: string | null;
  blockMessage: string | null;
  startsAt: string | null;
  expiresAt: string | null;
  closesAt: string | null;
  tournament: PublicTournamentDetailDto | null;
}

export interface TokenizedLiveScoringDto {
  accessible: boolean;
  blockCode: string | null;
  blockMessage: string | null;
  startsAt: string | null;
  expiresAt: string | null;
  tournament: PublicTournamentSummaryDto | null;
  liveMatches: PublicLiveMatchDto[];
  matches: PublicMatchDto[];
}

@Injectable({ providedIn: 'root' })
export class PublicPortalApiService {
  private readonly http = inject(HttpClient);

  getTournament(slug: string) {
    return this.http.get<PublicTournamentDetailDto>(`/api/v1/public/tournaments/${slug}`);
  }

  listTournaments(filters?: { q?: string; city?: string; level?: string; freeOnly?: boolean }) {
    const params: Record<string, string> = {};
    if (filters?.q) params['q'] = filters.q;
    if (filters?.city) params['city'] = filters.city;
    if (filters?.level) params['level'] = filters.level;
    if (filters?.freeOnly) params['freeOnly'] = 'true';
    return this.http.get<PublicTournamentSummaryDto[]>('/api/v1/public/tournaments', { params });
  }

  getRankings(q = '', city = '') {
    const params: Record<string, string> = {};
    if (q) params['q'] = q;
    if (city) params['city'] = city;
    return this.http.get<PublicRankingDto[]>('/api/v1/public/rankings', { params });
  }

  requestPublicWithdrawal(registrationCode: string, email: string, reason?: string) {
    return this.http.post<{ id: string; status: string }>('/api/v1/public/player/withdraw', {
      registrationCode,
      email,
      reason,
    });
  }

  getPlayerPassQrUrl(registrationCode: string, email: string) {
    return `/api/v1/public/player/pass-qr.png?registrationCode=${encodeURIComponent(registrationCode)}&email=${encodeURIComponent(email)}`;
  }

  getTokenizedPassQrUrl(token: string, registrationCode: string) {
    return `/api/v1/public/links/registration/${token}/pass-qr.png?code=${encodeURIComponent(registrationCode)}`;
  }

  getDraws(slug: string) {
    return this.http.get<PublicMatchDto[]>(`/api/v1/public/tournaments/${slug}/draws`);
  }

  getSchedule(slug: string) {
    return this.http.get<PublicMatchDto[]>(`/api/v1/public/tournaments/${slug}/schedule`);
  }

  getLive(slug: string) {
    return this.http.get<PublicLiveMatchDto[]>(`/api/v1/public/tournaments/${slug}/live`);
  }

  getResults(slug: string) {
    return this.http.get<PublicStandingDto[]>(`/api/v1/public/tournaments/${slug}/results`);
  }

  uploadSlugFile(slug: string, file: File, maxFileMb?: number | null) {
    const fd = new FormData();
    fd.append('file', file);
    const params: Record<string, string> = {};
    if (maxFileMb != null) params['maxFileMb'] = String(maxFileMb);
    return this.http.post<UploadedAssetDto>(`/api/v1/public/tournaments/${slug}/upload`, fd, { params });
  }

  checkSlugEligibility(
    slug: string,
    payload: {
      selectedCategoryIds: string[];
      fullName?: string;
      email?: string;
      phone?: string;
      gender?: string;
      dateOfBirth?: string | null;
      clubName?: string;
      customValues?: CustomValueInput[];
      partner?: {
        fullName?: string;
        email?: string;
        phone?: string;
        gender?: string;
        dateOfBirth?: string | null;
        partnerWanted?: boolean;
        customValues?: CustomValueInput[];
      };
    },
  ) {
    return this.http.post<EligibilityPreCheckResponse>(`/api/v1/public/tournaments/${slug}/check-eligibility`, payload);
  }

  checkTokenizedEligibility(
    token: string,
    payload: {
      selectedCategoryIds: string[];
      fullName?: string;
      email?: string;
      phone?: string;
      gender?: string;
      dateOfBirth?: string | null;
      clubName?: string;
      customValues?: CustomValueInput[];
      partner?: {
        fullName?: string;
        email?: string;
        phone?: string;
        gender?: string;
        dateOfBirth?: string | null;
        partnerWanted?: boolean;
        customValues?: CustomValueInput[];
      };
    },
  ) {
    return this.http.post<EligibilityPreCheckResponse>(`/api/v1/public/links/registration/${token}/check-eligibility`, payload);
  }

  registerPlayer(slug: string, payload: PublicRegistrationRequestPayload) {
    return this.http.post<PublicRegistrationResponse>(`/api/v1/public/tournaments/${slug}/register`, payload);
  }

  registerMultiCategory(slug: string, payload: MultiCategoryPublicRegistrationPayload) {
    return this.http.post<MultiCategoryRegistrationResponse>(
      `/api/v1/public/tournaments/${slug}/register-multi`,
      payload,
    );
  }

  getSandboxSignature(slug: string, orderId: string, gatewayPaymentId: string) {
    return this.http.get<{ gatewayOrderId: string; gatewayPaymentId: string; signature: string }>(
      `/api/v1/public/tournaments/${slug}/checkout/${orderId}/sandbox-signature`,
      { params: { gatewayPaymentId } },
    );
  }

  confirmCheckout(slug: string, orderId: string, gatewayPaymentId: string, signature: string) {
    return this.http.post<{ status: string }>(
      `/api/v1/public/tournaments/${slug}/checkout/${orderId}/confirm`,
      { gatewayPaymentId, signature, paymentMethod: 'UPI' },
    );
  }

  getTokenizedRegistration(token: string) {
    return this.http.get<TokenizedRegistrationPortalDto>(`/api/v1/public/links/registration/${token}`);
  }

  uploadTokenizedFile(token: string, file: File, maxFileMb?: number | null) {
    const fd = new FormData();
    fd.append('file', file);
    const params: Record<string, string> = {};
    if (maxFileMb != null) params['maxFileMb'] = String(maxFileMb);
    return this.http.post<UploadedAssetDto>(`/api/v1/public/links/registration/${token}/upload`, fd, { params });
  }

  submitTokenizedRegistration(token: string, payload: PublicRegistrationRequestPayload) {
    return this.http.post<PublicRegistrationResponse>(`/api/v1/public/links/registration/${token}/submit`, payload);
  }

  submitTokenizedMultiCategory(token: string, payload: MultiCategoryPublicRegistrationPayload) {
    return this.http.post<MultiCategoryRegistrationResponse>(
      `/api/v1/public/links/registration/${token}/submit-multi`,
      payload,
    );
  }

  confirmTokenizedCheckout(token: string, orderId: string, gatewayPaymentId: string, signature: string) {
    return this.http.post<{ status: string }>(
      `/api/v1/public/links/registration/${token}/checkout/${orderId}/confirm`,
      { gatewayPaymentId, signature, paymentMethod: 'UPI' },
    );
  }

  getTokenizedLiveScoring(token: string) {
    return this.http.get<TokenizedLiveScoringDto>(`/api/v1/public/links/live-scoring/${token}`);
  }

  getTokenizedLiveScoringStreamUrl(token: string) {
    return `/api/v1/public/links/live-scoring/${token}/stream`;
  }

  getRegistrationQrUrl(token: string, publicBaseUrl: string) {
    return `/api/v1/public/links/registration/${token}/qr.png?publicBaseUrl=${encodeURIComponent(publicBaseUrl)}`;
  }

  getLiveScoringQrUrl(token: string, publicBaseUrl: string) {
    return `/api/v1/public/links/live-scoring/${token}/qr.png?publicBaseUrl=${encodeURIComponent(publicBaseUrl)}`;
  }

  lookupPortal(registrationCode: string, email: string) {
    return this.http.get<PublicPortalLookupDto>('/api/v1/public/player/portal', {
      params: { registrationCode, email },
    });
  }

  requestPlayerOtp(email: string) {
    return this.http.post<PlayerOtpRequestResponse>('/api/v1/public/player/auth/request-otp', { email });
  }

  verifyPlayerOtp(email: string, otp: string) {
    return this.http.post<PlayerOtpVerifyResponse>('/api/v1/public/player/auth/verify-otp', { email, otp });
  }

  loadPlayerHub(portalToken: string) {
    return this.http.get<PlayerHubResponse>('/api/v1/public/player/hub', {
      headers: { 'X-Player-Portal-Token': portalToken },
    });
  }

  uploadPlayerHubFile(portalToken: string, tournamentId: string, file: File, maxFileMb?: number | null) {
    const fd = new FormData();
    fd.append('file', file);
    const params: Record<string, string> = { tournamentId };
    if (maxFileMb != null) params['maxFileMb'] = String(maxFileMb);
    return this.http.post<UploadedAssetDto>('/api/v1/public/player/hub/upload', fd, {
      headers: { 'X-Player-Portal-Token': portalToken },
      params,
    });
  }

  updatePlayerRegistration(portalToken: string, registrationId: string, payload: PlayerSelfEditPayload) {
    return this.http.put<PlayerHubRegistrationDto>(
      `/api/v1/public/player/registrations/${registrationId}`,
      payload,
      { headers: { 'X-Player-Portal-Token': portalToken } },
    );
  }
}
