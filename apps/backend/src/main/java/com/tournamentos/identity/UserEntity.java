package com.tournamentos.identity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "users")
class UserEntity {

    @Id
    private UUID id;

    @Column(nullable = false, length = 180)
    private String email;

    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

    @Column(length = 32)
    private String phone;

    @Column(name = "email_verified_at")
    private Instant emailVerifiedAt;

    @Column(name = "is_platform_admin", nullable = false)
    private boolean platformAdmin;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected UserEntity() {
    }

    UserEntity(UUID id, String email, String passwordHash, String fullName, String phone, Instant createdAt) {
        this.id = id;
        this.email = email;
        this.passwordHash = passwordHash;
        this.fullName = fullName;
        this.phone = phone;
        this.platformAdmin = false;
        this.status = "ACTIVE";
        this.createdAt = createdAt;
        this.updatedAt = createdAt;
    }

    UUID getId() { return id; }
    String getEmail() { return email; }
    String getPasswordHash() { return passwordHash; }
    String getFullName() { return fullName; }
    String getPhone() { return phone; }
    Instant getEmailVerifiedAt() { return emailVerifiedAt; }
    boolean isPlatformAdmin() { return platformAdmin; }
    String getStatus() { return status; }

    void markEmailVerified(Instant when) {
        this.emailVerifiedAt = when;
        this.updatedAt = when;
    }

    void updatePasswordHash(String newHash, Instant when) {
        this.passwordHash = newHash;
        this.updatedAt = when;
    }
}
