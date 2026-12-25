package com.tournamentos.teams;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "teams")
class TeamEntity {

    @Id
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "tournament_id", nullable = false)
    private UUID tournamentId;

    @Column(name = "category_id", nullable = false)
    private UUID categoryId;

    @Column(name = "display_name", nullable = false, length = 200)
    private String displayName;

    @Column(name = "custom_team_name", length = 160)
    private String customTeamName;

    @Column(name = "partnership_status", nullable = false, length = 32)
    private String partnershipStatus;

    @Column(name = "invite_token", length = 128)
    private String inviteToken;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected TeamEntity() {
    }

    TeamEntity(
            UUID id, UUID organizationId, UUID tournamentId, UUID categoryId,
            String displayName, String customTeamName, String partnershipStatus, String inviteToken, Instant now
    ) {
        this.id = id;
        this.organizationId = organizationId;
        this.tournamentId = tournamentId;
        this.categoryId = categoryId;
        this.displayName = displayName;
        this.customTeamName = customTeamName;
        this.partnershipStatus = partnershipStatus;
        this.inviteToken = inviteToken;
        this.createdAt = now;
        this.updatedAt = now;
    }

    UUID getId() { return id; }
    UUID getOrganizationId() { return organizationId; }
    String getDisplayName() { return displayName; }
    String getCustomTeamName() { return customTeamName; }
    String getPartnershipStatus() { return partnershipStatus; }

    void updateDisplayName(String displayName, String customTeamName, Instant now) {
        this.displayName = displayName;
        this.customTeamName = customTeamName;
        this.updatedAt = now;
    }

    void markConfirmed(Instant now) {
        this.partnershipStatus = "CONFIRMED";
        this.updatedAt = now;
    }
}

@Entity
@Table(name = "team_members")
class TeamMemberEntity {

    @Id
    private UUID id;

    @Column(name = "team_id", nullable = false)
    private UUID teamId;

    @Column(name = "player_id", nullable = false)
    private UUID playerId;

    @Column(nullable = false, length = 32)
    private String role;

    @Column(name = "confirmed_at")
    private Instant confirmedAt;

    protected TeamMemberEntity() {
    }

    TeamMemberEntity(UUID id, UUID teamId, UUID playerId, String role, Instant confirmedAt) {
        this.id = id;
        this.teamId = teamId;
        this.playerId = playerId;
        this.role = role;
        this.confirmedAt = confirmedAt;
    }

    UUID getId() { return id; }
    UUID getTeamId() { return teamId; }
    UUID getPlayerId() { return playerId; }
    String getRole() { return role; }
    Instant getConfirmedAt() { return confirmedAt; }

    void setPlayerId(UUID playerId, Instant confirmedAt) {
        this.playerId = playerId;
        this.confirmedAt = confirmedAt;
    }

    void confirm(Instant now) {
        this.confirmedAt = now;
    }
}
