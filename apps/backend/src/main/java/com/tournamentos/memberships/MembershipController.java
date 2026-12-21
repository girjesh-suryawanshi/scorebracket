package com.tournamentos.memberships;

import com.tournamentos.identity.AuthDtos;
import com.tournamentos.identity.IdentityAccountFacade;
import com.tournamentos.organizations.OrganizationDto;
import com.tournamentos.shared.AuthenticatedPrincipal;
import com.tournamentos.shared.SessionCookieAuthenticationFilter;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Memberships & Multi-Tenancy", description = "Organization switching, member RBAC, and invitations")
public class MembershipController {

    private final MembershipService membershipService;

    public MembershipController(MembershipService membershipService) {
        this.membershipService = membershipService;
    }

    public record SwitchOrgRequest(@NotNull UUID organizationId) {}
    public record CreateOrgRequest(@NotBlank @Size(max = 160) String name, @NotBlank @Size(max = 80) String country) {}
    public record InviteMemberRequest(@NotBlank @Email String email, @NotBlank String roleCode) {}
    public record UpdateRoleRequest(@NotBlank String roleCode) {}

    @GetMapping("/organizations")
    @Operation(summary = "List organizations accessible to the authenticated user")
    public List<IdentityAccountFacade.UserOrganizationView> listMyOrganizations(
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireAuth(principal);
        return membershipService.listUserOrganizations(principal.userId());
    }

    @PostMapping("/organizations")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create an additional organization for the authenticated user")
    public OrganizationDto createOrganization(
            @Valid @RequestBody CreateOrgRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            HttpServletRequest httpRequest
    ) {
        requireAuth(principal);
        String rawToken = SessionCookieAuthenticationFilter.extractSessionToken(httpRequest).orElse(null);
        return membershipService.createOrganization(principal.userId(), request.name(), request.country(), rawToken);
    }

    @PostMapping("/organizations/switch")
    @Operation(summary = "Switch active organization in current session")
    public AuthDtos.AuthMeResponse switchOrganization(
            @Valid @RequestBody SwitchOrgRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            HttpServletRequest httpRequest
    ) {
        requireAuth(principal);
        String rawToken = SessionCookieAuthenticationFilter.extractSessionToken(httpRequest).orElse(null);
        return membershipService.switchOrganization(principal.userId(), rawToken, request.organizationId());
    }

    @GetMapping("/organizations/{orgId}/members")
    @Operation(summary = "List members of an organization")
    public List<IdentityAccountFacade.OrgMemberView> listMembers(
            @PathVariable UUID orgId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return membershipService.listMembers(orgId);
    }

    @PatchMapping("/organizations/{orgId}/members/{memberId}")
    @Operation(summary = "Update a member's organization role")
    public IdentityAccountFacade.OrgMemberView updateMemberRole(
            @PathVariable UUID orgId,
            @PathVariable UUID memberId,
            @Valid @RequestBody UpdateRoleRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantPermission(principal, orgId, "org.members.manage");
        return membershipService.updateMemberRole(orgId, memberId, request.roleCode(), principal.userId());
    }

    @DeleteMapping("/organizations/{orgId}/members/{memberId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Remove a member from an organization")
    public void removeMember(
            @PathVariable UUID orgId,
            @PathVariable UUID memberId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantPermission(principal, orgId, "org.members.manage");
        membershipService.removeMember(orgId, memberId, principal.userId());
    }

    @GetMapping("/organizations/{orgId}/invitations")
    @Operation(summary = "List organization invitations")
    public List<MembershipService.InvitationDto> listInvitations(
            @PathVariable UUID orgId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantPermission(principal, orgId, "org.members.manage");
        return membershipService.listInvitations(orgId);
    }

    @PostMapping("/organizations/{orgId}/invitations")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Invite a user to an organization")
    public MembershipService.InvitationDto createInvitation(
            @PathVariable UUID orgId,
            @Valid @RequestBody InviteMemberRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantPermission(principal, orgId, "org.members.manage");
        return membershipService.createInvitation(orgId, principal.userId(), request.email(), request.roleCode());
    }

    @DeleteMapping("/organizations/{orgId}/invitations/{invitationId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Revoke an organization invitation")
    public void revokeInvitation(
            @PathVariable UUID orgId,
            @PathVariable UUID invitationId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantPermission(principal, orgId, "org.members.manage");
        membershipService.revokeInvitation(orgId, invitationId, principal.userId());
    }

    @PostMapping("/invitations/{token}/accept")
    @Operation(summary = "Accept an organization invitation")
    public AuthDtos.AuthMeResponse acceptInvitation(
            @PathVariable String token,
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            HttpServletRequest httpRequest
    ) {
        requireAuth(principal);
        String rawSession = SessionCookieAuthenticationFilter.extractSessionToken(httpRequest).orElse(null);
        return membershipService.acceptInvitation(principal.userId(), token, rawSession);
    }

    private void requireAuth(AuthenticatedPrincipal principal) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
    }

    private void requireTenantMembership(AuthenticatedPrincipal principal, UUID orgId) {
        requireAuth(principal);
        if (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied for organization.");
        }
    }

    private void requireTenantPermission(AuthenticatedPrincipal principal, UUID orgId, String permission) {
        requireTenantMembership(principal, orgId);
        if (!principal.hasPermission(permission)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing permission: " + permission);
        }
    }
}
