package com.tournamentos.players;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "players")
class PlayerEntity {

    @Id
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "player_code", nullable = false, length = 32)
    private String playerCode;

    @Column(name = "full_name", nullable = false, length = 140)
    private String fullName;

    @Column(length = 180)
    private String email;

    @Column(length = 32)
    private String phone;

    @Column(nullable = false, length = 24)
    private String gender;

    @Column(name = "date_of_birth")
    private LocalDate dateOfBirth;

    @Column(name = "club_name", length = 160)
    private String clubName;

    @Column(length = 100)
    private String city;

    @Column(nullable = false, length = 80)
    private String country;

    @Column(name = "verification_status", nullable = false, length = 32)
    private String verificationStatus;

    @Column(name = "is_minor", nullable = false)
    private boolean minor;

    @Column(name = "guardian_name", length = 140)
    private String guardianName;

    @Column(name = "guardian_phone", length = 32)
    private String guardianPhone;

    @Column(name = "guardian_email", length = 180)
    private String guardianEmail;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "photo_asset_id")
    private UUID photoAssetId;

    @Column(name = "custom_attributes_json", columnDefinition = "TEXT")
    private String customAttributesJson;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected PlayerEntity() {
    }

    PlayerEntity(
            UUID id,
            UUID organizationId,
            String playerCode,
            String fullName,
            String email,
            String phone,
            String gender,
            LocalDate dateOfBirth,
            String clubName,
            String city,
            String country,
            boolean minor,
            String guardianName,
            String guardianPhone,
            String guardianEmail,
            Instant now
    ) {
        this.id = id;
        this.organizationId = organizationId;
        this.playerCode = playerCode;
        this.fullName = fullName;
        this.email = email;
        this.phone = phone;
        this.gender = gender;
        this.dateOfBirth = dateOfBirth;
        this.clubName = clubName;
        this.city = city;
        this.country = country;
        this.verificationStatus = "PENDING";
        this.minor = minor;
        this.guardianName = guardianName;
        this.guardianPhone = guardianPhone;
        this.guardianEmail = guardianEmail;
        this.status = "ACTIVE";
        this.createdAt = now;
        this.updatedAt = now;
    }

    UUID getId() { return id; }
    UUID getOrganizationId() { return organizationId; }
    String getPlayerCode() { return playerCode; }
    String getFullName() { return fullName; }
    String getEmail() { return email; }
    String getPhone() { return phone; }
    String getGender() { return gender; }
    LocalDate getDateOfBirth() { return dateOfBirth; }
    String getClubName() { return clubName; }
    String getCity() { return city; }
    String getCountry() { return country; }
    String getVerificationStatus() { return verificationStatus; }
    boolean isMinor() { return minor; }
    String getGuardianName() { return guardianName; }
    String getGuardianPhone() { return guardianPhone; }
    String getGuardianEmail() { return guardianEmail; }
    String getStatus() { return status; }
    UUID getPhotoAssetId() { return photoAssetId; }
    String getCustomAttributesJson() { return customAttributesJson; }
    String getPhotoAssetIdString() { return photoAssetId != null ? photoAssetId.toString() : null; }
    Instant getDeletedAt() { return deletedAt; }
    void setVerificationStatus(String verificationStatus, Instant now) {
        this.verificationStatus = verificationStatus;
        this.updatedAt = now;
    }
    void markDeleted(Instant now) {
        this.status = "DELETED";
        this.deletedAt = now;
        this.updatedAt = now;
    }
    void setPhotoAssetId(UUID photoAssetId, Instant now) {
        this.photoAssetId = photoAssetId;
        this.updatedAt = now;
    }
    void setCustomAttributesJson(String customAttributesJson, Instant now) {
        this.customAttributesJson = customAttributesJson;
        this.updatedAt = now;
    }

    void update(
            String fullName, String email, String phone, String gender,
            LocalDate dob, String clubName, String city, String country,
            boolean minor, String guardianName, String guardianPhone, String guardianEmail,
            String verificationStatus, Instant now
    ) {
        this.fullName = fullName;
        this.email = email;
        this.phone = phone;
        this.gender = gender;
        this.dateOfBirth = dob;
        this.clubName = clubName;
        this.city = city;
        this.country = country;
        this.minor = minor;
        this.guardianName = guardianName;
        this.guardianPhone = guardianPhone;
        this.guardianEmail = guardianEmail;
        if (verificationStatus != null && !verificationStatus.isBlank()) {
            this.verificationStatus = verificationStatus;
        }
        this.updatedAt = now;
    }
}

@Entity
@Table(name = "player_profiles")
class PlayerProfileEntity {

    @Id
    private UUID id;

    @Column(name = "player_id", nullable = false, unique = true)
    private UUID playerId;

    @Column(name = "playing_hand", nullable = false, length = 16)
    private String playingHand;

    @Column(name = "bai_id", length = 64)
    private String baiId;

    @Column(name = "bwf_id", length = 64)
    private String bwfId;

    @Column(name = "ranking_points", nullable = false)
    private int rankingPoints;

    @Column(name = "emergency_contact_name", length = 140)
    private String emergencyContactName;

    @Column(name = "emergency_contact_phone", length = 32)
    private String emergencyContactPhone;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected PlayerProfileEntity() {
    }

    PlayerProfileEntity(UUID id, UUID playerId, String playingHand, String baiId, String bwfId, int rankingPoints, Instant updatedAt) {
        this.id = id;
        this.playerId = playerId;
        this.playingHand = playingHand;
        this.baiId = baiId;
        this.bwfId = bwfId;
        this.rankingPoints = rankingPoints;
        this.updatedAt = updatedAt;
    }

    String getPlayingHand() { return playingHand; }
    String getBaiId() { return baiId; }
    String getBwfId() { return bwfId; }
    int getRankingPoints() { return rankingPoints; }
    String getEmergencyContactName() { return emergencyContactName; }
    String getEmergencyContactPhone() { return emergencyContactPhone; }
    String getNotes() { return notes; }

    void update(String playingHand, String baiId, String bwfId, int rankingPoints, String ecName, String ecPhone, String notes, Instant now) {
        this.playingHand = playingHand;
        this.baiId = baiId;
        this.bwfId = bwfId;
        this.rankingPoints = rankingPoints;
        this.emergencyContactName = ecName;
        this.emergencyContactPhone = ecPhone;
        this.notes = notes;
        this.updatedAt = now;
    }
}

@Entity
@Table(name = "consent_records")
class ConsentRecordEntity {

    @Id
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "player_id", nullable = false)
    private UUID playerId;

    @Column(name = "guardian_name", nullable = false, length = 140)
    private String guardianName;

    @Column(name = "guardian_phone", length = 32)
    private String guardianPhone;

    @Column(name = "guardian_email", length = 180)
    private String guardianEmail;

    @Column(name = "consent_type", nullable = false, length = 48)
    private String consentType;

    @Column(nullable = false)
    private boolean accepted;

    @Column(name = "ip_address", length = 64)
    private String ipAddress;

    @Column(name = "recorded_at", nullable = false)
    private Instant recordedAt;

    protected ConsentRecordEntity() {
    }

    ConsentRecordEntity(UUID id, UUID organizationId, UUID playerId, String guardianName, String guardianPhone, String guardianEmail, String ipAddress, Instant recordedAt) {
        this.id = id;
        this.organizationId = organizationId;
        this.playerId = playerId;
        this.guardianName = guardianName;
        this.guardianPhone = guardianPhone;
        this.guardianEmail = guardianEmail;
        this.consentType = "MINOR_GUARDIAN";
        this.accepted = true;
        this.ipAddress = ipAddress;
        this.recordedAt = recordedAt;
    }

    UUID getId() { return id; }
    String getGuardianName() { return guardianName; }
    Instant getRecordedAt() { return recordedAt; }
}
