package com.tournamentos.memberships;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "invitations")
class InvitationEntity {

    @Id
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(nullable = false, length = 180)
    private String email;

    @Column(name = "role_id", nullable = false)
    private UUID roleId;

    @Column(name = "invited_by_user_id", nullable = false)
    private UUID invitedByUserId;

    @Column(name = "token_hash", nullable = false, unique = true, length = 128)
    private String tokenHash;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "accepted_at")
    private Instant acceptedAt;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected InvitationEntity() {
    }

    InvitationEntity(
            UUID id,
            UUID organizationId,
            String email,
            UUID roleId,
            UUID invitedByUserId,
            String tokenHash,
            Instant expiresAt,
            Instant createdAt
    ) {
        this.id = id;
        this.organizationId = organizationId;
        this.email = email;
        this.roleId = roleId;
        this.invitedByUserId = invitedByUserId;
        this.tokenHash = tokenHash;
        this.expiresAt = expiresAt;
        this.createdAt = createdAt;
    }

    UUID getId() { return id; }
    UUID getOrganizationId() { return organizationId; }
    String getEmail() { return email; }
    UUID getRoleId() { return roleId; }
    Instant getExpiresAt() { return expiresAt; }
    Instant getAcceptedAt() { return acceptedAt; }
    Instant getRevokedAt() { return revokedAt; }
    Instant getCreatedAt() { return createdAt; }

    void markAccepted(Instant when) { this.acceptedAt = when; }
    void revoke(Instant when) { this.revokedAt = when; }
}
