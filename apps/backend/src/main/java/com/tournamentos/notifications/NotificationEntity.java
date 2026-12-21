package com.tournamentos.notifications;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "in_app_notifications")
class NotificationEntity {

    @Id
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "recipient_user_id")
    private UUID recipientUserId;

    @Column(nullable = false, length = 48)
    private String category;

    @Column(nullable = false, length = 160)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String body;

    @Column(name = "link_route", length = 255)
    private String linkRoute;

    @Column(name = "read_at")
    private Instant readAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected NotificationEntity() {
    }

    NotificationEntity(
            UUID id,
            UUID organizationId,
            UUID recipientUserId,
            String category,
            String title,
            String body,
            String linkRoute,
            Instant createdAt
    ) {
        this.id = id;
        this.organizationId = organizationId;
        this.recipientUserId = recipientUserId;
        this.category = category;
        this.title = title;
        this.body = body;
        this.linkRoute = linkRoute;
        this.createdAt = createdAt;
    }

    UUID getId() { return id; }
    UUID getOrganizationId() { return organizationId; }
    UUID getRecipientUserId() { return recipientUserId; }
    String getCategory() { return category; }
    String getTitle() { return title; }
    String getBody() { return body; }
    String getLinkRoute() { return linkRoute; }
    Instant getReadAt() { return readAt; }
    Instant getCreatedAt() { return createdAt; }

    void markRead(Instant at) {
        if (this.readAt == null) {
            this.readAt = at;
        }
    }
}
