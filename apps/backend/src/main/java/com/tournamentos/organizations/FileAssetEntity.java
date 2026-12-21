package com.tournamentos.organizations;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "file_assets")
class FileAssetEntity {

    @Id
    private UUID id;

    @Column(name = "organization_id")
    private UUID organizationId;

    @Column(name = "owner_type", nullable = false, length = 64)
    private String ownerType;

    @Column(name = "owner_id", nullable = false)
    private UUID ownerId;

    @Column(name = "storage_key", nullable = false, unique = true, length = 512)
    private String storageKey;

    @Column(name = "original_filename", nullable = false, length = 255)
    private String originalFilename;

    @Column(name = "mime_type", nullable = false, length = 128)
    private String mimeType;

    @Column(name = "byte_size", nullable = false)
    private long byteSize;

    @Column(nullable = false, length = 64)
    private String sha256;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected FileAssetEntity() {
    }

    FileAssetEntity(
            UUID id,
            UUID organizationId,
            String ownerType,
            UUID ownerId,
            String storageKey,
            String originalFilename,
            String mimeType,
            long byteSize,
            String sha256,
            Instant createdAt
    ) {
        this.id = id;
        this.organizationId = organizationId;
        this.ownerType = ownerType;
        this.ownerId = ownerId;
        this.storageKey = storageKey;
        this.originalFilename = originalFilename;
        this.mimeType = mimeType;
        this.byteSize = byteSize;
        this.sha256 = sha256;
        this.createdAt = createdAt;
    }

    UUID getId() { return id; }
    UUID getOrganizationId() { return organizationId; }
    String getStorageKey() { return storageKey; }
    String getOriginalFilename() { return originalFilename; }
    String getMimeType() { return mimeType; }
}
