package com.tournamentos.identity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "organization_memberships")
class MembershipEntity {

    @Id
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "role_id", nullable = false)
    private UUID roleId;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected MembershipEntity() {
    }

    MembershipEntity(UUID id, UUID organizationId, UUID userId, UUID roleId, Instant createdAt) {
        this.id = id;
        this.organizationId = organizationId;
        this.userId = userId;
        this.roleId = roleId;
        this.status = "ACTIVE";
        this.createdAt = createdAt;
    }

    UUID getId() { return id; }
    UUID getOrganizationId() { return organizationId; }
    UUID getUserId() { return userId; }
    UUID getRoleId() { return roleId; }
    String getStatus() { return status; }
    Instant getCreatedAt() { return createdAt; }

    void updateRole(UUID newRoleId) {
        this.roleId = newRoleId;
    }

    void revoke() {
        this.status = "REMOVED";
    }
}
