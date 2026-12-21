package com.tournamentos.tournaments;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "tournament_staff")
class TournamentStaffEntity {

    @Id
    private UUID id;

    @Column(name = "tournament_id", nullable = false)
    private UUID tournamentId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "staff_role", nullable = false, length = 48)
    private String staffRole;

    @Column(name = "assigned_by_user_id")
    private UUID assignedByUserId;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected TournamentStaffEntity() {
    }

    TournamentStaffEntity(UUID id, UUID tournamentId, UUID userId, String staffRole, UUID assignedByUserId, Instant createdAt) {
        this.id = id;
        this.tournamentId = tournamentId;
        this.userId = userId;
        this.staffRole = staffRole;
        this.assignedByUserId = assignedByUserId;
        this.createdAt = createdAt;
    }

    UUID getId() { return id; }
    UUID getTournamentId() { return tournamentId; }
    UUID getUserId() { return userId; }
    String getStaffRole() { return staffRole; }
    Instant getCreatedAt() { return createdAt; }
}

@Entity
@Table(name = "tournament_status_history")
class TournamentStatusHistoryEntity {

    @Id
    private UUID id;

    @Column(name = "tournament_id", nullable = false)
    private UUID tournamentId;

    @Column(name = "from_status", length = 48)
    private String fromStatus;

    @Column(name = "to_status", nullable = false, length = 48)
    private String toStatus;

    @Column(name = "changed_by_user_id")
    private UUID changedByUserId;

    @Column(columnDefinition = "TEXT")
    private String reason;

    @Column(name = "changed_at", nullable = false)
    private Instant changedAt;

    protected TournamentStatusHistoryEntity() {
    }

    TournamentStatusHistoryEntity(
            UUID id,
            UUID tournamentId,
            String fromStatus,
            String toStatus,
            UUID changedByUserId,
            String reason,
            Instant changedAt
    ) {
        this.id = id;
        this.tournamentId = tournamentId;
        this.fromStatus = fromStatus;
        this.toStatus = toStatus;
        this.changedByUserId = changedByUserId;
        this.reason = reason;
        this.changedAt = changedAt;
    }

    UUID getId() { return id; }
    String getFromStatus() { return fromStatus; }
    String getToStatus() { return toStatus; }
    String getReason() { return reason; }
    Instant getChangedAt() { return changedAt; }
}
