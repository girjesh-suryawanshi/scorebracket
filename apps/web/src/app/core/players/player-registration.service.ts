import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { switchMap } from 'rxjs';
import { AuthService } from '../auth/auth.service';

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
}

@Injectable({ providedIn: 'root' })
export class PlayerRegistrationService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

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

  recordConsent(orgId: string, playerId: string, payload: { guardianName: string; guardianPhone?: string; guardianEmail?: string }) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<PlayerDto>(`/api/v1/organizations/${orgId}/players/${playerId}/consent`, payload),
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

  listRegistrations(orgId: string, tournamentId: string, status = '', categoryId = '') {
    let params = new HttpParams();
    if (status) params = params.set('status', status);
    if (categoryId) params = params.set('categoryId', categoryId);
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
      autoConfirmPartner?: boolean;
      couponCode?: string | null;
    },
  ) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<RegistrationDto>(
          `/api/v1/organizations/${orgId}/tournaments/${tournamentId}/registrations`,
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
}
