package com.tournamentos.organizations;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "organizations")
class OrganizationEntity {

    @Id
    private UUID id;

    @Column(nullable = false, length = 160)
    private String name;

    @Column(nullable = false, unique = true, length = 180)
    private String slug;

    @Column(name = "org_type", nullable = false, length = 64)
    private String orgType;

    @Column(nullable = false, length = 80)
    private String country;

    @Column(nullable = false, length = 64)
    private String timezone;

    @Column(name = "contact_email", length = 180)
    private String contactEmail;

    @Column(name = "contact_phone", length = 32)
    private String contactPhone;

    @Column(name = "logo_asset_id")
    private UUID logoAssetId;

    @Column(name = "onboarding_completed_at")
    private Instant onboardingCompletedAt;

    @Column(name = "default_locale", nullable = false, length = 16)
    private String defaultLocale = "en-IN";

    @Column(name = "brand_color", nullable = false, length = 16)
    private String brandColor = "#0755FF";

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected OrganizationEntity() {
    }

    OrganizationEntity(
            UUID id,
            String name,
            String slug,
            String orgType,
            String country,
            String timezone,
            String contactEmail,
            String contactPhone,
            Instant createdAt
    ) {
        this.id = id;
        this.name = name;
        this.slug = slug;
        this.orgType = orgType;
        this.country = country;
        this.timezone = timezone;
        this.contactEmail = contactEmail;
        this.contactPhone = contactPhone;
        this.status = "ACTIVE";
        this.createdAt = createdAt;
        this.updatedAt = createdAt;
    }

    UUID getId() { return id; }
    String getName() { return name; }
    String getSlug() { return slug; }
    String getOrgType() { return orgType; }
    String getCountry() { return country; }
    String getTimezone() { return timezone; }
    String getContactEmail() { return contactEmail; }
    String getContactPhone() { return contactPhone; }
    UUID getLogoAssetId() { return logoAssetId; }
    Instant getOnboardingCompletedAt() { return onboardingCompletedAt; }
    String getDefaultLocale() { return defaultLocale; }
    String getBrandColor() { return brandColor; }
    String getStatus() { return status; }

    void updateSettings(
            String name,
            String orgType,
            String country,
            String timezone,
            String defaultLocale,
            String contactEmail,
            String contactPhone,
            String brandColor
    ) {
        this.name = name;
        this.orgType = orgType;
        this.country = country;
        this.timezone = timezone;
        this.defaultLocale = defaultLocale;
        this.contactEmail = contactEmail;
        this.contactPhone = contactPhone;
        this.brandColor = brandColor;
        this.updatedAt = Instant.now();
    }

    void updateOnboarding(String orgType, String timezone, String contactEmail, String contactPhone) {
        this.orgType = orgType;
        this.timezone = timezone;
        this.contactEmail = contactEmail;
        this.contactPhone = contactPhone;
        if (this.onboardingCompletedAt == null) {
            this.onboardingCompletedAt = Instant.now();
        }
        this.updatedAt = Instant.now();
    }

    void setLogoAssetId(UUID logoAssetId) {
        this.logoAssetId = logoAssetId;
        this.updatedAt = Instant.now();
    }
}
