package com.tournamentos.audit;

import com.tournamentos.shared.CorrelationIdFilter;
import org.slf4j.MDC;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Append-only audit trail writer and tenant-scoped reader.
 */
@Service
public class AuditService {

    private final AuditLogRepository repository;

    AuditService(AuditLogRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public void record(
            UUID organizationId,
            UUID actorUserId,
            String action,
            String resourceType,
            String resourceId,
            String metadataJson
    ) {
        repository.save(new AuditLogEntity(
                UUID.randomUUID(),
                organizationId,
                actorUserId,
                action,
                resourceType,
                resourceId,
                MDC.get(CorrelationIdFilter.MDC_KEY),
                metadataJson,
                Instant.now()
        ));
    }

    @Transactional(readOnly = true)
    public List<AuditLogDto> listRecentForOrganization(UUID organizationId, int limit) {
        int capped = Math.max(1, Math.min(limit, 50));
        return repository.findByOrganizationIdOrderByCreatedAtDesc(organizationId, PageRequest.of(0, capped))
                .stream()
                .map(e -> new AuditLogDto(
                        e.getId(),
                        e.getOrganizationId(),
                        e.getActorUserId(),
                        e.getAction(),
                        e.getResourceType(),
                        e.getResourceId(),
                        e.getCorrelationId(),
                        e.getMetadataJson(),
                        e.getCreatedAt()
                ))
                .toList();
    }
}
