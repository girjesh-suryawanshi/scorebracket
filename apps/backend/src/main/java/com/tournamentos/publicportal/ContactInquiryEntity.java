package com.tournamentos.publicportal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "contact_inquiries")
class ContactInquiryEntity {

    @Id
    private UUID id;

    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

    @Column(nullable = false, length = 180)
    private String email;

    @Column(name = "organization_name", length = 160)
    private String organizationName;

    @Column(length = 32)
    private String phone;

    @Column(nullable = false, length = 160)
    private String subject;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String message;

    @Column(name = "ip_address", length = 64)
    private String ipAddress;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected ContactInquiryEntity() {
    }

    ContactInquiryEntity(
            UUID id,
            String fullName,
            String email,
            String organizationName,
            String phone,
            String subject,
            String message,
            String ipAddress,
            Instant createdAt
    ) {
        this.id = id;
        this.fullName = fullName;
        this.email = email;
        this.organizationName = organizationName;
        this.phone = phone;
        this.subject = subject;
        this.message = message;
        this.ipAddress = ipAddress;
        this.createdAt = createdAt;
    }

    UUID getId() {
        return id;
    }

    Instant getCreatedAt() {
        return createdAt;
    }
}
