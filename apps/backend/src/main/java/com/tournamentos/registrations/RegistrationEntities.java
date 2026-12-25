package com.tournamentos.registrations;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "registrations")
class RegistrationEntity {

    @Id
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "tournament_id", nullable = false)
    private UUID tournamentId;

    @Column(name = "category_id", nullable = false)
    private UUID categoryId;

    @Column(name = "team_id")
    private UUID teamId;

    @Column(name = "registration_code", nullable = false, unique = true, length = 48)
    private String registrationCode;

    @Column(name = "entry_type", nullable = false, length = 16)
    private String entryType;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "payment_status", nullable = false, length = 32)
    private String paymentStatus;

    @Column(name = "seed_number")
    private Integer seedNumber;

    @Column(name = "reservation_expires_at")
    private Instant reservationExpiresAt;

    @Column(name = "approved_by_user_id")
    private UUID approvedByUserId;

    @Column(name = "approved_at")
    private Instant approvedAt;

    @Column(name = "withdrawn_at")
    private Instant withdrawnAt;

    @Column(name = "partner_wanted", nullable = false)
    private boolean partnerWanted = false;

    @Column(name = "partner_notes", length = 200)
    private String partnerNotes;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected RegistrationEntity() {
    }

    RegistrationEntity(
            UUID id,
            UUID organizationId,
            UUID tournamentId,
            UUID categoryId,
            UUID teamId,
            String registrationCode,
            String entryType,
            String status,
            String paymentStatus,
            Instant reservationExpiresAt,
            Instant now
    ) {
        this.id = id;
        this.organizationId = organizationId;
        this.tournamentId = tournamentId;
        this.categoryId = categoryId;
        this.teamId = teamId;
        this.registrationCode = registrationCode;
        this.entryType = entryType;
        this.status = status;
        this.paymentStatus = paymentStatus;
        this.reservationExpiresAt = reservationExpiresAt;
        this.createdAt = now;
        this.updatedAt = now;
    }

    UUID getId() { return id; }
    UUID getOrganizationId() { return organizationId; }
    UUID getTournamentId() { return tournamentId; }
    UUID getCategoryId() { return categoryId; }
    UUID getTeamId() { return teamId; }
    String getRegistrationCode() { return registrationCode; }
    String getEntryType() { return entryType; }
    String getStatus() { return status; }
    String getPaymentStatus() { return paymentStatus; }
    Integer getSeedNumber() { return seedNumber; }
    Instant getReservationExpiresAt() { return reservationExpiresAt; }
    Instant getCreatedAt() { return createdAt; }
    boolean isPartnerWanted() { return partnerWanted; }
    String getPartnerNotes() { return partnerNotes; }

    void setPartnerWanted(boolean partnerWanted, String partnerNotes) {
        this.partnerWanted = partnerWanted;
        this.partnerNotes = partnerNotes;
    }

    void assignDoublesTeam(UUID teamId, Instant now) {
        this.teamId = teamId;
        this.partnerWanted = false;
        this.updatedAt = now;
    }

    void approve(UUID reviewerId, Instant now) {
        this.status = "APPROVED";
        this.reservationExpiresAt = null;
        this.approvedByUserId = reviewerId;
        this.approvedAt = now;
        this.updatedAt = now;
    }

    void markPaidAndApprove(UUID actorUserId, Instant now) {
        this.paymentStatus = "PAID";
        this.status = "APPROVED";
        this.reservationExpiresAt = null;
        if (this.approvedAt == null) {
            this.approvedAt = now;
            this.approvedByUserId = actorUserId;
        }
        this.updatedAt = now;
    }

    void markRefunded(Instant now) {
        this.paymentStatus = "REFUNDED";
        this.updatedAt = now;
    }

    void reject(Instant now) {
        this.status = "REJECTED";
        this.reservationExpiresAt = null;
        this.updatedAt = now;
    }

    void withdraw(Instant now) {
        this.status = "WITHDRAWN";
        this.reservationExpiresAt = null;
        this.withdrawnAt = now;
        this.updatedAt = now;
    }

    void promoteFromWaitlist(String nextStatus, Instant reservationExpiresAt, Instant now) {
        this.status = nextStatus;
        this.reservationExpiresAt = reservationExpiresAt;
        this.updatedAt = now;
    }
}

@Entity
@Table(name = "registration_participants")
class RegistrationParticipantEntity {

    @Id
    private UUID id;

    @Column(name = "registration_id", nullable = false)
    private UUID registrationId;

    @Column(name = "category_id", nullable = false)
    private UUID categoryId;

    @Column(name = "player_id", nullable = false)
    private UUID playerId;

    @Column(name = "active_flag", nullable = false)
    private boolean activeFlag;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected RegistrationParticipantEntity() {
    }

    RegistrationParticipantEntity(UUID id, UUID registrationId, UUID categoryId, UUID playerId, Instant createdAt) {
        this.id = id;
        this.registrationId = registrationId;
        this.categoryId = categoryId;
        this.playerId = playerId;
        this.activeFlag = true;
        this.createdAt = createdAt;
    }

    UUID getPlayerId() { return playerId; }
    boolean isActiveFlag() { return activeFlag; }
    void deactivate() { this.activeFlag = false; }
}

@Entity
@Table(name = "eligibility_records")
class EligibilityRecordEntity {

    @Id
    private UUID id;

    @Column(name = "registration_id", nullable = false)
    private UUID registrationId;

    @Column(name = "player_id", nullable = false)
    private UUID playerId;

    @Column(name = "age_verified", nullable = false)
    private boolean ageVerified;

    @Column(name = "gender_verified", nullable = false)
    private boolean genderVerified;

    @Column(name = "review_status", nullable = false, length = 32)
    private String reviewStatus;

    @Column(name = "reviewer_user_id")
    private UUID reviewerUserId;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    protected EligibilityRecordEntity() {
    }

    EligibilityRecordEntity(UUID id, UUID registrationId, UUID playerId, boolean ageVerified, boolean genderVerified, String reviewStatus) {
        this.id = id;
        this.registrationId = registrationId;
        this.playerId = playerId;
        this.ageVerified = ageVerified;
        this.genderVerified = genderVerified;
        this.reviewStatus = reviewStatus;
    }

    void markReviewed(String status, UUID reviewerUserId, Instant now) {
        this.reviewStatus = status;
        this.ageVerified = "APPROVED".equals(status);
        this.genderVerified = "APPROVED".equals(status);
        this.reviewerUserId = reviewerUserId;
        this.reviewedAt = now;
    }
}

@Entity
@Table(name = "waitlist_entries")
class WaitlistEntryEntity {

    @Id
    private UUID id;

    @Column(name = "category_id", nullable = false)
    private UUID categoryId;

    @Column(name = "registration_id", nullable = false, unique = true)
    private UUID registrationId;

    @Column(name = "position_seq", nullable = false)
    private long positionSeq;

    @Column(name = "promoted_at")
    private Instant promotedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected WaitlistEntryEntity() {
    }

    WaitlistEntryEntity(UUID id, UUID categoryId, UUID registrationId, long positionSeq, Instant createdAt) {
        this.id = id;
        this.categoryId = categoryId;
        this.registrationId = registrationId;
        this.positionSeq = positionSeq;
        this.createdAt = createdAt;
    }

    UUID getRegistrationId() { return registrationId; }
    long getPositionSeq() { return positionSeq; }
    void markPromoted(Instant at) { this.promotedAt = at; }
}

@Entity
@Table(name = "check_in_records")
class CheckInRecordEntity {

    @Id
    private UUID id;

    @Column(name = "registration_id", nullable = false, unique = true)
    private UUID registrationId;

    @Column(name = "checked_in_by_user_id")
    private UUID checkedInByUserId;

    @Column(name = "checked_in_at", nullable = false)
    private Instant checkedInAt;

    @Column(length = 255)
    private String notes;

    protected CheckInRecordEntity() {
    }

    CheckInRecordEntity(UUID id, UUID registrationId, UUID checkedInByUserId, Instant checkedInAt, String notes) {
        this.id = id;
        this.registrationId = registrationId;
        this.checkedInByUserId = checkedInByUserId;
        this.checkedInAt = checkedInAt;
        this.notes = notes;
    }
}
