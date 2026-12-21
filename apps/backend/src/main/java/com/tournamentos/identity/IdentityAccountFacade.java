package com.tournamentos.identity;

import com.tournamentos.audit.AuditService;
import com.tournamentos.organizations.OrganizationDto;
import com.tournamentos.organizations.OrganizationService;
import com.tournamentos.permissions.PermissionService;
import com.tournamentos.shared.TokenHashUtil;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Public facade exposed by identity module for multi-organization membership & session switching.
 */
@Service
public class IdentityAccountFacade {

    private final UserRepository userRepository;
    private final MembershipRepository membershipRepository;
    private final SessionRepository sessionRepository;
    private final OrganizationService organizationService;
    private final PermissionService permissionService;
    private final AuditService auditService;

    IdentityAccountFacade(
            UserRepository userRepository,
            MembershipRepository membershipRepository,
            SessionRepository sessionRepository,
            OrganizationService organizationService,
            PermissionService permissionService,
            AuditService auditService
    ) {
        this.userRepository = userRepository;
        this.membershipRepository = membershipRepository;
        this.sessionRepository = sessionRepository;
        this.organizationService = organizationService;
        this.permissionService = permissionService;
        this.auditService = auditService;
    }

    public record UserOrganizationView(
            OrganizationDto organization,
            String roleCode,
            String roleName
    ) {
    }

    public record OrgMemberView(
            UUID membershipId,
            UUID userId,
            String email,
            String fullName,
            String roleCode,
            String roleName,
            String status,
            Instant joinedAt
    ) {
    }

    @Transactional(readOnly = true)
    public List<UserOrganizationView> listUserOrganizations(UUID userId) {
        return membershipRepository.findByUserIdAndStatusOrderByCreatedAtAsc(userId, "ACTIVE").stream()
                .map(m -> {
                    OrganizationDto org = organizationService.getOrganization(m.getOrganizationId());
                    var role = permissionService.getRoleById(m.getRoleId());
                    return new UserOrganizationView(org, role.code(), role.name());
                })
                .toList();
    }

    @Transactional
    public AuthDtos.AuthMeResponse switchActiveOrganization(UUID userId, String rawSessionToken, UUID targetOrgId) {
        MembershipEntity membership = membershipRepository
                .findByOrganizationIdAndUserIdAndStatus(targetOrgId, userId, "ACTIVE")
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied for target organization."));

        if (rawSessionToken != null && !rawSessionToken.isBlank()) {
            sessionRepository.findByTokenHash(TokenHashUtil.sha256Hex(rawSessionToken))
                    .ifPresent(session -> {
                        session.switchOrganization(targetOrgId);
                        sessionRepository.save(session);
                    });
        }

        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found."));
        var role = permissionService.getRoleById(membership.getRoleId());
        var perms = permissionService.getPermissionsForRole(membership.getRoleId());
        OrganizationDto org = organizationService.getOrganization(targetOrgId);

        auditService.record(targetOrgId, userId, "ORGANIZATION_SWITCHED", "ORGANIZATION", targetOrgId.toString(), null);
        return new AuthDtos.AuthMeResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getEmailVerifiedAt() != null,
                user.isPlatformAdmin(),
                org,
                role.code(),
                perms
        );
    }

    @Transactional
    public OrganizationDto createAdditionalOrganization(UUID userId, String name, String country, String rawSessionToken) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found."));
        OrganizationDto org = organizationService.createOrganization(name, country, user.getEmail(), user.getPhone(), userId);
        var ownerRole = permissionService.getSystemRole("ORG_OWNER");
        membershipRepository.save(new MembershipEntity(UUID.randomUUID(), org.id(), userId, ownerRole.id(), Instant.now()));
        if (rawSessionToken != null && !rawSessionToken.isBlank()) {
            sessionRepository.findByTokenHash(TokenHashUtil.sha256Hex(rawSessionToken))
                    .ifPresent(s -> {
                        s.switchOrganization(org.id());
                        sessionRepository.save(s);
                    });
        }
        return org;
    }

    @Transactional(readOnly = true)
    public List<OrgMemberView> listOrganizationMembers(UUID orgId) {
        return membershipRepository.findByOrganizationIdAndStatusOrderByCreatedAtAsc(orgId, "ACTIVE").stream()
                .map(m -> {
                    UserEntity u = userRepository.findById(m.getUserId()).orElseThrow();
                    var role = permissionService.getRoleById(m.getRoleId());
                    return new OrgMemberView(
                            m.getId(),
                            u.getId(),
                            u.getEmail(),
                            u.getFullName(),
                            role.code(),
                            role.name(),
                            m.getStatus(),
                            m.getCreatedAt()
                    );
                })
                .toList();
    }

    @Transactional
    public OrgMemberView updateMemberRole(UUID orgId, UUID membershipId, String newRoleCode, UUID actorUserId) {
        MembershipEntity m = membershipRepository.findById(membershipId)
                .filter(item -> orgId.equals(item.getOrganizationId()) && "ACTIVE".equals(item.getStatus()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Member not found."));

        var currentRole = permissionService.getRoleById(m.getRoleId());
        var targetRole = permissionService.getSystemRole(newRoleCode);

        if ("ORG_OWNER".equals(currentRole.code()) && !"ORG_OWNER".equals(targetRole.code())) {
            long ownerCount = membershipRepository.countByOrganizationIdAndRoleIdAndStatus(orgId, currentRole.id(), "ACTIVE");
            if (ownerCount <= 1) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot demote the last organization owner.");
            }
        }

        m.updateRole(targetRole.id());
        membershipRepository.save(m);
        auditService.record(orgId, actorUserId, "MEMBER_ROLE_UPDATED", "MEMBERSHIP", membershipId.toString(), "{\"role\":\"" + targetRole.code() + "\"}");

        UserEntity u = userRepository.findById(m.getUserId()).orElseThrow();
        return new OrgMemberView(m.getId(), u.getId(), u.getEmail(), u.getFullName(), targetRole.code(), targetRole.name(), m.getStatus(), m.getCreatedAt());
    }

    @Transactional
    public void removeMember(UUID orgId, UUID membershipId, UUID actorUserId) {
        MembershipEntity m = membershipRepository.findById(membershipId)
                .filter(item -> orgId.equals(item.getOrganizationId()) && "ACTIVE".equals(item.getStatus()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Member not found."));

        var currentRole = permissionService.getRoleById(m.getRoleId());
        if ("ORG_OWNER".equals(currentRole.code())) {
            long ownerCount = membershipRepository.countByOrganizationIdAndRoleIdAndStatus(orgId, currentRole.id(), "ACTIVE");
            if (ownerCount <= 1) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot remove the last organization owner.");
            }
        }
        m.revoke();
        membershipRepository.save(m);
        auditService.record(orgId, actorUserId, "MEMBER_REMOVED", "MEMBERSHIP", membershipId.toString(), null);
    }

    @Transactional
    public void addMembershipIfAbsent(UUID orgId, UUID userId, UUID roleId) {
        var existing = membershipRepository.findByOrganizationIdAndUserIdAndStatus(orgId, userId, "ACTIVE");
        if (existing.isEmpty()) {
            membershipRepository.save(new MembershipEntity(UUID.randomUUID(), orgId, userId, roleId, Instant.now()));
        }
    }

    @Transactional(readOnly = true)
    public OptionalUserInfo findUserById(UUID userId) {
        return userRepository.findById(userId)
                .map(u -> new OptionalUserInfo(u.getId(), u.getEmail(), u.getFullName()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found."));
    }

    public record OptionalUserInfo(UUID id, String email, String fullName) {
    }
}
