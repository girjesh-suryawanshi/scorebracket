package com.tournamentos.notifications;

import com.tournamentos.audit.AuditService;
import com.tournamentos.organizations.OrganizationOnboardedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class NotificationService {

    private final NotificationRepository repository;
    private final AuditService auditService;

    NotificationService(NotificationRepository repository, AuditService auditService) {
        this.repository = repository;
        this.auditService = auditService;
    }

    public record NotificationDto(
            UUID id,
            UUID organizationId,
            String category,
            String title,
            String body,
            String linkRoute,
            boolean read,
            Instant readAt,
            Instant createdAt
    ) {
    }

    @EventListener
    @Transactional
    public void onOrganizationOnboarded(OrganizationOnboardedEvent event) {
        create(
                event.organizationId(),
                null,
                "WORKSPACE",
                "Organization workspace configured",
                event.organizationName() + " completed initial onboarding and is ready for tournament setup.",
                "/app/settings"
        );
    }

    @Transactional
    public NotificationDto create(
            UUID organizationId,
            UUID recipientUserId,
            String category,
            String title,
            String body,
            String linkRoute
    ) {
        NotificationEntity entity = repository.save(new NotificationEntity(
                UUID.randomUUID(),
                organizationId,
                recipientUserId,
                category,
                title,
                body,
                linkRoute,
                Instant.now()
        ));
        return toDto(entity);
    }

    @Transactional(readOnly = true)
    public List<NotificationDto> listForUser(UUID orgId, UUID userId) {
        return repository.findVisibleForUser(orgId, userId, PageRequest.of(0, 50)).stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public long countUnread(UUID orgId, UUID userId) {
        return repository.countUnreadForUser(orgId, userId);
    }

    @Transactional
    public NotificationDto markRead(UUID orgId, UUID userId, UUID notificationId) {
        NotificationEntity entity = repository.findByIdAndOrganizationId(notificationId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification not found."));
        if (entity.getRecipientUserId() != null && !entity.getRecipientUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Cannot modify another user's notification.");
        }
        entity.markRead(Instant.now());
        NotificationEntity saved = repository.save(entity);
        auditService.record(orgId, userId, "NOTIFICATION_READ", "NOTIFICATION", notificationId.toString(), null);
        return toDto(saved);
    }

    @Transactional
    public long markAllRead(UUID orgId, UUID userId) {
        List<NotificationEntity> items = repository.findVisibleForUser(orgId, userId, PageRequest.of(0, 100));
        Instant now = Instant.now();
        long updated = 0;
        for (NotificationEntity item : items) {
            if (item.getReadAt() == null) {
                item.markRead(now);
                repository.save(item);
                updated++;
            }
        }
        if (updated > 0) {
            auditService.record(orgId, userId, "NOTIFICATIONS_MARKED_READ", "NOTIFICATION", orgId.toString(), null);
        }
        return updated;
    }

    private NotificationDto toDto(NotificationEntity e) {
        return new NotificationDto(
                e.getId(),
                e.getOrganizationId(),
                e.getCategory(),
                e.getTitle(),
                e.getBody(),
                e.getLinkRoute(),
                e.getReadAt() != null,
                e.getReadAt(),
                e.getCreatedAt()
        );
    }
}
