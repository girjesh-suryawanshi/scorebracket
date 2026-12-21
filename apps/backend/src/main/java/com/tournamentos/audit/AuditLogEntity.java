package com.tournamentos.audit;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "audit_logs")
class AuditLogEntity {

    @Id
    private UUID id;

    @Column(name = "organization_id")
    private UUID organizationId;

    @Column(name = "actor_user_id")
    private UUID actorUserId;

    @Column(nullable = false, length = 100)
    private String action;

    @Column(name = "resource_type", nullable = false, length = 64)
    private String resourceType;

    @Column(name = "resource_id", length = 128)
    private String resourceId;

    @Column(name = "correlation_id", length = 64)
    private String correlationId;

    @Column(name = "metadata_json", columnDefinition = "TEXT")
    private String metadataJson;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected AuditLogEntity() {
    }

    AuditLogEntity(
            UUID id,
            UUID organizationId,
            UUID actorUserId,
            String action,
            String resourceType,
            String resourceId,
            String correlationId,
            String metadataJson,
            Instant createdAt
    ) {
        this.id = id;
        this.organizationId = organizationId;
        this.actorUserId = actorUserId;
        this.action = action;
        this.resourceType = resourceType;
        this.resourceId = resourceId;
        this.correlationId = correlationId;
        this.metadataJson = metadataJson;
        this.createdAt = createdAt;
    }

    UUID getId() { return id; }
    UUID getOrganizationId() { return organizationId; }
    UUID getActorUserId() { return actorUserId; }
    String getAction() { return action; }
    String getResourceType() { return resourceType; }
    String getResourceId() { return resourceId; }
    String getCorrelationId() { return correlationId; }
    String getMetadataJson() { return metadataJson; }
    Instant getCreatedAt() { return createdAt; }
}
