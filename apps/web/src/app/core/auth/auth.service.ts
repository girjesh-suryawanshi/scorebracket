import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { catchError, finalize, firstValueFrom, map, of, switchMap, tap } from 'rxjs';
import { setIntentionalLogout } from './auth.interceptor';
import {
  AuthActionResponse,
  AuthMeResponse,
  LoginPayload,
  OnboardingPayload,
  OrganizationDto,
  RegisterOrganizationPayload,
} from './auth.models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly _user = signal<AuthMeResponse | null>(null);
  private readonly _initialized = signal(false);

  readonly user = this._user.asReadonly();
  readonly initialized = this._initialized.asReadonly();
  readonly isAuthenticated = computed(() => this._user() !== null);
  readonly activeOrganization = computed(() => this._user()?.activeOrganization ?? null);

  hasPermission(permission: string): boolean {
    const u = this._user();
    if (!u) return false;
    if (u.platformAdmin || u.roleCode === 'ORG_OWNER' || u.roleCode === 'ORG_ADMIN') return true;
    return u.permissions?.includes(permission) ?? false;
  }

  async ensureSessionLoaded(): Promise<AuthMeResponse | null> {
    if (!isPlatformBrowser(this.platformId)) {
      return null;
    }
    if (this._initialized()) {
      return this._user();
    }
    return firstValueFrom(
      this.http.get<{ authenticated: boolean; user: AuthMeResponse | null }>('/api/v1/auth/session').pipe(
        map((res) => (res.authenticated ? res.user : null)),
        tap((me) => {
          this._user.set(me);
          this._initialized.set(true);
        }),
        catchError(() => {
          this._user.set(null);
          this._initialized.set(true);
          return of(null);
        }),
      ),
    );
  }

  refreshCsrf() {
    return this.http.get<{ token: string }>('/api/v1/auth/csrf');
  }

  registerOrganization(payload: RegisterOrganizationPayload) {
    setIntentionalLogout(false);
    return this.http
      .post<AuthMeResponse>('/api/v1/auth/register-organization', payload)
      .pipe(
        tap((me) => {
          this._user.set(me);
          this._initialized.set(true);
        }),
      );
  }

  login(payload: LoginPayload) {
    setIntentionalLogout(false);
    return this.http.post<AuthMeResponse>('/api/v1/auth/login', payload).pipe(
      tap((me) => {
        this._user.set(me);
        this._initialized.set(true);
      }),
    );
  }

  logout() {
    setIntentionalLogout(true);
    return this.refreshCsrf().pipe(
      switchMap(() => this.http.post<void>('/api/v1/auth/logout', {})),
      tap(() => {
        this._user.set(null);
        this._initialized.set(true);
      }),
      finalize(() => {
        setTimeout(() => setIntentionalLogout(false), 1500);
      }),
    );
  }

  verifyEmail(token: string) {
    return this.http.post<AuthActionResponse>('/api/v1/auth/verify-email', { token }).pipe(
      tap(() => {
        const current = this._user();
        if (current) {
          this._user.set({ ...current, emailVerified: true });
        }
      }),
    );
  }

  resendVerification(email: string) {
    return this.http.post<AuthActionResponse>('/api/v1/auth/resend-verification', { email });
  }

  forgotPassword(email: string) {
    return this.http.post<AuthActionResponse>('/api/v1/auth/forgot-password', { email });
  }

  resetPassword(token: string, newPassword: string) {
    return this.http.post<AuthActionResponse>('/api/v1/auth/reset-password', { token, newPassword });
  }

  completeOnboarding(orgId: string, payload: OnboardingPayload) {
    return this.refreshCsrf().pipe(
      switchMap(() => this.http.post<OrganizationDto>(`/api/v1/organizations/${orgId}/onboarding`, payload)),
      tap((org) => {
        const current = this._user();
        if (current) {
          this._user.set({ ...current, activeOrganization: org });
        }
      }),
    );
  }

  uploadLogo(orgId: string, file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return this.refreshCsrf().pipe(
      switchMap(() => this.http.post<OrganizationDto>(`/api/v1/organizations/${orgId}/logo`, formData)),
      tap((org) => {
        const current = this._user();
        if (current) {
          this._user.set({ ...current, activeOrganization: org });
        }
      }),
      map((org) => org),
    );
  }

  clearLocalSession(): void {
    this._user.set(null);
    this._initialized.set(true);
  }

  setCurrentUser(me: AuthMeResponse): void {
    this._user.set(me);
    this._initialized.set(true);
  }

  async reloadSession(): Promise<AuthMeResponse | null> {
    this._initialized.set(false);
    return this.ensureSessionLoaded();
  }
}
