package com.tournamentos.memberships;

import com.tournamentos.audit.AuditService;
import com.tournamentos.identity.AuthDtos;
import com.tournamentos.identity.IdentityAccountFacade;
import com.tournamentos.organizations.OrganizationDto;
import com.tournamentos.permissions.PermissionService;
import com.tournamentos.shared.TokenHashUtil;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class MembershipService {

    private static final Duration INVITATION_TTL = Duration.ofDays(7);
    private static final Set<String> INVITABLE_ROLES = Set.of(
            "ORG_OWNER", "ORG_ADMIN", "TOURNAMENT_DIRECTOR", "REGISTRATION_MANAGER", "FINANCE_MANAGER", "UMPIRE"
    );

    private final InvitationRepository invitationRepository;
    private final IdentityAccountFacade identityAccountFacade;
    private final PermissionService permissionService;
    private final AuditService auditService;
    private final Environment environment;

    MembershipService(
            InvitationRepository invitationRepository,
            IdentityAccountFacade identityAccountFacade,
            PermissionService permissionService,
            AuditService auditService,
            Environment environment
    ) {
        this.invitationRepository = invitationRepository;
        this.identityAccountFacade = identityAccountFacade;
        this.permissionService = permissionService;
        this.auditService = auditService;
        this.environment = environment;
    }

    public record InvitationDto(
            UUID id,
            UUID organizationId,
            String email,
            String roleCode,
            String roleName,
            String status,
            Instant expiresAt,
            Instant createdAt,
            String devToken
    ) {
    }

    @Transactional(readOnly = true)
    public List<IdentityAccountFacade.UserOrganizationView> listUserOrganizations(UUID userId) {
        return identityAccountFacade.listUserOrganizations(userId);
    }

    @Transactional
    public AuthDtos.AuthMeResponse switchOrganization(UUID userId, String rawSessionToken, UUID targetOrgId) {
        return identityAccountFacade.switchActiveOrganization(userId, rawSessionToken, targetOrgId);
    }

    @Transactional
    public OrganizationDto createOrganization(UUID userId, String name, String country, String rawSessionToken) {
        return identityAccountFacade.createAdditionalOrganization(userId, name, country, rawSessionToken);
    }

    @Transactional(readOnly = true)
    public List<IdentityAccountFacade.OrgMemberView> listMembers(UUID orgId) {
        return identityAccountFacade.listOrganizationMembers(orgId);
    }

    @Transactional
    public IdentityAccountFacade.OrgMemberView updateMemberRole(
            UUID orgId,
            UUID membershipId,
            String roleCode,
            UUID actorUserId
    ) {
        if (!INVITABLE_ROLES.contains(roleCode)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid organization role code.");
        }
        return identityAccountFacade.updateMemberRole(orgId, membershipId, roleCode, actorUserId);
    }

    @Transactional
    public void removeMember(UUID orgId, UUID membershipId, UUID actorUserId) {
        identityAccountFacade.removeMember(orgId, membershipId, actorUserId);
    }

    @Transactional(readOnly = true)
    public List<InvitationDto> listInvitations(UUID orgId) {
        return invitationRepository.findByOrganizationIdOrderByCreatedAtDesc(orgId).stream()
                .map(inv -> toDto(inv, null))
                .toList();
    }

    @Transactional
    public InvitationDto createInvitation(UUID orgId, UUID actorUserId, String rawEmail, String roleCode) {
        if (!INVITABLE_ROLES.contains(roleCode)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid role for invitation.");
        }
        String email = rawEmail.trim().toLowerCase(Locale.ROOT);
        var role = permissionService.getSystemRole(roleCode);
        String rawToken = TokenHashUtil.generateOpaqueToken(32);
        Instant now = Instant.now();

        InvitationEntity saved = invitationRepository.save(new InvitationEntity(
                UUID.randomUUID(),
                orgId,
                email,
                role.id(),
                actorUserId,
                TokenHashUtil.sha256Hex(rawToken),
                now.plus(INVITATION_TTL),
                now
        ));

        auditService.record(orgId, actorUserId, "INVITATION_CREATED", "INVITATION", saved.getId().toString(), null);
        String devToken = environment.acceptsProfiles(Profiles.of("dev", "test")) ? rawToken : null;
        return toDto(saved, devToken);
    }

    @Transactional
    public void revokeInvitation(UUID orgId, UUID invitationId, UUID actorUserId) {
        InvitationEntity inv = invitationRepository.findById(invitationId)
                .filter(i -> orgId.equals(i.getOrganizationId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Invitation not found."));
        if (inv.getAcceptedAt() == null && inv.getRevokedAt() == null) {
            inv.revoke(Instant.now());
            invitationRepository.save(inv);
            auditService.record(orgId, actorUserId, "INVITATION_REVOKED", "INVITATION", invitationId.toString(), null);
        }
    }

    @Transactional
    public AuthDtos.AuthMeResponse acceptInvitation(UUID userId, String rawToken, String rawSessionToken) {
        InvitationEntity inv = invitationRepository.findByTokenHash(TokenHashUtil.sha256Hex(rawToken))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid invitation token."));

        Instant now = Instant.now();
        if (inv.getAcceptedAt() != null || inv.getRevokedAt() != null || inv.getExpiresAt().isBefore(now)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invitation has expired, been revoked, or was already accepted.");
        }

        var user = identityAccountFacade.findUserById(userId);
        if (!user.email().equalsIgnoreCase(inv.getEmail())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Invitation email does not match your account.");
        }

        inv.markAccepted(now);
        invitationRepository.save(inv);
        identityAccountFacade.addMembershipIfAbsent(inv.getOrganizationId(), userId, inv.getRoleId());
        auditService.record(inv.getOrganizationId(), userId, "INVITATION_ACCEPTED", "INVITATION", inv.getId().toString(), null);

        return identityAccountFacade.switchActiveOrganization(userId, rawSessionToken, inv.getOrganizationId());
    }

    private InvitationDto toDto(InvitationEntity inv, String devToken) {
        var role = permissionService.getRoleById(inv.getRoleId());
        String status;
        if (inv.getAcceptedAt() != null) {
            status = "ACCEPTED";
        } else if (inv.getRevokedAt() != null) {
            status = "REVOKED";
        } else if (inv.getExpiresAt().isBefore(Instant.now())) {
            status = "EXPIRED";
        } else {
            status = "PENDING";
        }
        return new InvitationDto(
                inv.getId(),
                inv.getOrganizationId(),
                inv.getEmail(),
                role.code(),
                role.name(),
                status,
                inv.getExpiresAt(),
                inv.getCreatedAt(),
                devToken
        );
    }
}
