package com.tournamentos.audit;

import java.time.Instant;
import java.util.UUID;

public record AuditLogDto(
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
}
