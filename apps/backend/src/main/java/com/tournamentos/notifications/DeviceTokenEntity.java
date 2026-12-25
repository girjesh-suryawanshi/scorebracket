package com.tournamentos.notifications;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_device_tokens")
class DeviceTokenEntity {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "device_token", nullable = false, unique = true, length = 512)
    private String deviceToken;

    @Column(nullable = false, length = 24)
    private String platform;

    @Column(name = "app_version", length = 32)
    private String appVersion;

    @Column(nullable = false)
    private boolean active;

    @Column(name = "last_seen_at", nullable = false)
    private Instant lastSeenAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected DeviceTokenEntity() {
    }

    DeviceTokenEntity(
            UUID id,
            UUID userId,
            String deviceToken,
            String platform,
            String appVersion,
            Instant now
    ) {
        this.id = id;
        this.userId = userId;
        this.deviceToken = deviceToken;
        this.platform = platform;
        this.appVersion = appVersion;
        this.active = true;
        this.lastSeenAt = now;
        this.createdAt = now;
    }

    UUID getId() { return id; }
    UUID getUserId() { return userId; }
    String getDeviceToken() { return deviceToken; }
    String getPlatform() { return platform; }
    String getAppVersion() { return appVersion; }
    boolean isActive() { return active; }
    Instant getLastSeenAt() { return lastSeenAt; }

    void reassignAndActivate(UUID userId, String platform, String appVersion, Instant now) {
        this.userId = userId;
        this.platform = platform;
        this.appVersion = appVersion;
        this.active = true;
        this.lastSeenAt = now;
    }

    void deactivate(Instant now) {
        this.active = false;
        this.lastSeenAt = now;
    }
}
