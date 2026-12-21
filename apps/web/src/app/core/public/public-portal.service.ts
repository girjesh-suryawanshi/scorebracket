import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

export interface PublicCategoryDto {
  id: string;
  code: string;
  name: string;
  discipline: string;
  matchFormat: string;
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
  categories: PublicCategoryDto[];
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
  roundName: string;
  courtName: string | null;
  player1Name: string;
  player2Name: string;
  currentGame: number;
  side1Points: number;
  side2Points: number;
  scoreSummary: string | null;
  status: string;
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

@Injectable({ providedIn: 'root' })
export class PublicPortalApiService {
  private readonly http = inject(HttpClient);

  getTournament(slug: string) {
    return this.http.get<PublicTournamentDetailDto>(`/api/v1/public/tournaments/${slug}`);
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

  registerPlayer(
    slug: string,
    payload: {
      categoryId: string;
      fullName: string;
      email: string;
      phone?: string;
      gender: string;
      clubName?: string;
      guardianName?: string;
      guardianPhone?: string;
    },
  ) {
    return this.http.post<PublicRegistrationResponse>(`/api/v1/public/tournaments/${slug}/register`, payload);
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

  lookupPortal(registrationCode: string, email: string) {
    return this.http.get<PublicPortalLookupDto>('/api/v1/public/player/portal', {
      params: { registrationCode, email },
    });
  }
}
