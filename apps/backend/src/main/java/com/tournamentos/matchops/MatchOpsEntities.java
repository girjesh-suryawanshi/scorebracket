package com.tournamentos.matchops;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "match_operations")
class MatchOperationEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "tournament_id", nullable = false)
    private UUID tournamentId;

    @Column(name = "match_id", nullable = false, unique = true)
    private UUID matchId;

    @Column(name = "court_id")
    private UUID courtId;

    @Column(name = "ops_state", nullable = false, length = 32)
    private String opsState = "QUEUED";

    @Column(name = "player1_checked_in", nullable = false)
    private boolean player1CheckedIn;

    @Column(name = "player2_checked_in", nullable = false)
    private boolean player2CheckedIn;

    @Column(name = "called_at")
    private Instant calledAt;

    @Column(name = "warmup_started_at")
    private Instant warmupStartedAt;

    @Column(name = "live_started_at")
    private Instant liveStartedAt;

    @Column(name = "delay_reason")
    private String delayReason;

    @Column
    private String notes;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getOrganizationId() { return organizationId; }
    public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
    public UUID getTournamentId() { return tournamentId; }
    public void setTournamentId(UUID tournamentId) { this.tournamentId = tournamentId; }
    public UUID getMatchId() { return matchId; }
    public void setMatchId(UUID matchId) { this.matchId = matchId; }
    public UUID getCourtId() { return courtId; }
    public void setCourtId(UUID courtId) { this.courtId = courtId; }
    public String getOpsState() { return opsState; }
    public void setOpsState(String opsState) { this.opsState = opsState; }
    public boolean isPlayer1CheckedIn() { return player1CheckedIn; }
    public void setPlayer1CheckedIn(boolean player1CheckedIn) { this.player1CheckedIn = player1CheckedIn; }
    public boolean isPlayer2CheckedIn() { return player2CheckedIn; }
    public void setPlayer2CheckedIn(boolean player2CheckedIn) { this.player2CheckedIn = player2CheckedIn; }
    public Instant getCalledAt() { return calledAt; }
    public void setCalledAt(Instant calledAt) { this.calledAt = calledAt; }
    public Instant getWarmupStartedAt() { return warmupStartedAt; }
    public void setWarmupStartedAt(Instant warmupStartedAt) { this.warmupStartedAt = warmupStartedAt; }
    public Instant getLiveStartedAt() { return liveStartedAt; }
    public void setLiveStartedAt(Instant liveStartedAt) { this.liveStartedAt = liveStartedAt; }
    public String getDelayReason() { return delayReason; }
    public void setDelayReason(String delayReason) { this.delayReason = delayReason; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

@Entity
@Table(name = "match_incidents")
class MatchIncidentEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "tournament_id", nullable = false)
    private UUID tournamentId;

    @Column(name = "match_id", nullable = false)
    private UUID matchId;

    @Column(name = "incident_type", nullable = false, length = 32)
    private String incidentType;

    @Column(nullable = false, length = 16)
    private String severity = "WARNING";

    @Column(nullable = false)
    private String description;

    @Column(name = "recorded_by_user_id")
    private UUID recordedByUserId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getOrganizationId() { return organizationId; }
    public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
    public UUID getTournamentId() { return tournamentId; }
    public void setTournamentId(UUID tournamentId) { this.tournamentId = tournamentId; }
    public UUID getMatchId() { return matchId; }
    public void setMatchId(UUID matchId) { this.matchId = matchId; }
    public String getIncidentType() { return incidentType; }
    public void setIncidentType(String incidentType) { this.incidentType = incidentType; }
    public String getSeverity() { return severity; }
    public void setSeverity(String severity) { this.severity = severity; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public UUID getRecordedByUserId() { return recordedByUserId; }
    public void setRecordedByUserId(UUID recordedByUserId) { this.recordedByUserId = recordedByUserId; }
    public Instant getCreatedAt() { return createdAt; }
}

@Entity
@Table(name = "match_exceptional_outcomes")
class MatchExceptionalOutcomeEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "match_id", nullable = false, unique = true)
    private UUID matchId;

    @Column(name = "outcome_type", nullable = false, length = 32)
    private String outcomeType;

    @Column(name = "winner_slot")
    private Integer winnerSlot;

    @Column(nullable = false)
    private String reason;

    @Column(name = "recorded_by_user_id")
    private UUID recordedByUserId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getOrganizationId() { return organizationId; }
    public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
    public UUID getMatchId() { return matchId; }
    public void setMatchId(UUID matchId) { this.matchId = matchId; }
    public String getOutcomeType() { return outcomeType; }
    public void setOutcomeType(String outcomeType) { this.outcomeType = outcomeType; }
    public Integer getWinnerSlot() { return winnerSlot; }
    public void setWinnerSlot(Integer winnerSlot) { this.winnerSlot = winnerSlot; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public UUID getRecordedByUserId() { return recordedByUserId; }
    public void setRecordedByUserId(UUID recordedByUserId) { this.recordedByUserId = recordedByUserId; }
    public Instant getCreatedAt() { return createdAt; }
}
