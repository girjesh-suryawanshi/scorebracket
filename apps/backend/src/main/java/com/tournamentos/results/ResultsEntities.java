package com.tournamentos.results;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "category_finalizations")
class CategoryFinalizationEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "tournament_id", nullable = false)
    private UUID tournamentId;

    @Column(name = "category_id", nullable = false, unique = true)
    private UUID categoryId;

    @Column(name = "is_locked", nullable = false)
    private boolean locked = true;

    @Column(name = "finalized_by_user_id")
    private UUID finalizedByUserId;

    @Column(name = "finalized_at", nullable = false)
    private Instant finalizedAt = Instant.now();

    @Column(name = "unfinalized_reason")
    private String unfinalizedReason;

    public UUID getId() { return id; }
    public UUID getOrganizationId() { return organizationId; }
    public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
    public UUID getTournamentId() { return tournamentId; }
    public void setTournamentId(UUID tournamentId) { this.tournamentId = tournamentId; }
    public UUID getCategoryId() { return categoryId; }
    public void setCategoryId(UUID categoryId) { this.categoryId = categoryId; }
    public boolean isLocked() { return locked; }
    public void setLocked(boolean locked) { this.locked = locked; }
    public UUID getFinalizedByUserId() { return finalizedByUserId; }
    public void setFinalizedByUserId(UUID finalizedByUserId) { this.finalizedByUserId = finalizedByUserId; }
    public Instant getFinalizedAt() { return finalizedAt; }
    public void setFinalizedAt(Instant finalizedAt) { this.finalizedAt = finalizedAt; }
    public String getUnfinalizedReason() { return unfinalizedReason; }
    public void setUnfinalizedReason(String unfinalizedReason) { this.unfinalizedReason = unfinalizedReason; }
}

@Entity
@Table(name = "standings")
class StandingEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "tournament_id", nullable = false)
    private UUID tournamentId;

    @Column(name = "category_id", nullable = false)
    private UUID categoryId;

    @Column(name = "registration_id", nullable = false)
    private UUID registrationId;

    @Column(name = "participant_name", nullable = false, length = 200)
    private String participantName;

    @Column(name = "rank_position", nullable = false)
    private int rankPosition;

    @Column(name = "award_label", length = 64)
    private String awardLabel;

    @Column(name = "matches_played", nullable = false)
    private int matchesPlayed;

    @Column(name = "matches_won", nullable = false)
    private int matchesWon;

    @Column(name = "matches_lost", nullable = false)
    private int matchesLost;

    @Column(name = "games_won", nullable = false)
    private int gamesWon;

    @Column(name = "games_lost", nullable = false)
    private int gamesLost;

    @Column(name = "points_for", nullable = false)
    private int pointsFor;

    @Column(name = "points_against", nullable = false)
    private int pointsAgainst;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getOrganizationId() { return organizationId; }
    public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
    public UUID getTournamentId() { return tournamentId; }
    public void setTournamentId(UUID tournamentId) { this.tournamentId = tournamentId; }
    public UUID getCategoryId() { return categoryId; }
    public void setCategoryId(UUID categoryId) { this.categoryId = categoryId; }
    public UUID getRegistrationId() { return registrationId; }
    public void setRegistrationId(UUID registrationId) { this.registrationId = registrationId; }
    public String getParticipantName() { return participantName; }
    public void setParticipantName(String participantName) { this.participantName = participantName; }
    public int getRankPosition() { return rankPosition; }
    public void setRankPosition(int rankPosition) { this.rankPosition = rankPosition; }
    public String getAwardLabel() { return awardLabel; }
    public void setAwardLabel(String awardLabel) { this.awardLabel = awardLabel; }
    public int getMatchesPlayed() { return matchesPlayed; }
    public void setMatchesPlayed(int matchesPlayed) { this.matchesPlayed = matchesPlayed; }
    public int getMatchesWon() { return matchesWon; }
    public void setMatchesWon(int matchesWon) { this.matchesWon = matchesWon; }
    public int getMatchesLost() { return matchesLost; }
    public void setMatchesLost(int matchesLost) { this.matchesLost = matchesLost; }
    public int getGamesWon() { return gamesWon; }
    public void setGamesWon(int gamesWon) { this.gamesWon = gamesWon; }
    public int getGamesLost() { return gamesLost; }
    public void setGamesLost(int gamesLost) { this.gamesLost = gamesLost; }
    public int getPointsFor() { return pointsFor; }
    public void setPointsFor(int pointsFor) { this.pointsFor = pointsFor; }
    public int getPointsAgainst() { return pointsAgainst; }
    public void setPointsAgainst(int pointsAgainst) { this.pointsAgainst = pointsAgainst; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
