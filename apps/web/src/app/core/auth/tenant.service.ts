import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { switchMap } from 'rxjs';
import { AuthMeResponse, OrganizationDto } from './auth.models';
import { AuthService } from './auth.service';

export interface UserOrganizationView {
  organization: OrganizationDto;
  roleCode: string;
  roleName: string;
}

export interface OrgMemberView extends Record<string, unknown> {
  membershipId: string;
  userId: string;
  email: string;
  fullName: string;
  roleCode: string;
  roleName: string;
  status: string;
  joinedAt: string;
}

export interface InvitationDto {
  id: string;
  organizationId: string;
  email: string;
  roleCode: string;
  roleName: string;
  status: string;
  expiresAt: string;
  createdAt: string;
  devToken?: string | null;
}

@Injectable({ providedIn: 'root' })
export class TenantService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  listMyOrganizations() {
    return this.http.get<UserOrganizationView[]>('/api/v1/organizations');
  }

  createOrganization(name: string, country: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() => this.http.post<OrganizationDto>('/api/v1/organizations', { name, country })),
    );
  }

  switchOrganization(organizationId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() => this.http.post<AuthMeResponse>('/api/v1/organizations/switch', { organizationId })),
    );
  }

  listMembers(orgId: string) {
    return this.http.get<OrgMemberView[]>(`/api/v1/organizations/${orgId}/members`);
  }

  updateMemberRole(orgId: string, membershipId: string, roleCode: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.patch<OrgMemberView>(`/api/v1/organizations/${orgId}/members/${membershipId}`, { roleCode }),
      ),
    );
  }

  removeMember(orgId: string, membershipId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() => this.http.delete<void>(`/api/v1/organizations/${orgId}/members/${membershipId}`)),
    );
  }

  listInvitations(orgId: string) {
    return this.http.get<InvitationDto[]>(`/api/v1/organizations/${orgId}/invitations`);
  }

  createInvitation(orgId: string, email: string, roleCode: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() =>
        this.http.post<InvitationDto>(`/api/v1/organizations/${orgId}/invitations`, { email, roleCode }),
      ),
    );
  }

  revokeInvitation(orgId: string, invitationId: string) {
    return this.auth.refreshCsrf().pipe(
      switchMap(() => this.http.delete<void>(`/api/v1/organizations/${orgId}/invitations/${invitationId}`)),
    );
  }
}
