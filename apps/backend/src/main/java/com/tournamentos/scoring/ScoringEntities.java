package com.tournamentos.scoring;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "scoring_sessions")
class ScoringSessionEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "tournament_id", nullable = false)
    private UUID tournamentId;

    @Column(name = "match_id", nullable = false, unique = true)
    private UUID matchId;

    @Column(name = "scorer_user_id")
    private UUID scorerUserId;

    @Column(nullable = false)
    private long version = 0;

    @Column(name = "best_of_games", nullable = false)
    private int bestOfGames = 3;

    @Column(name = "points_to_win", nullable = false)
    private int pointsToWin = 21;

    @Column(name = "cap_points", nullable = false)
    private int capPoints = 30;

    @Column(name = "win_by_two", nullable = false)
    private boolean winByTwo = true;

    @Column(name = "interval_at_points", nullable = false)
    private int intervalAtPoints = 11;

    @Column(name = "is_doubles", nullable = false)
    private boolean doubles;

    @Column(name = "current_game", nullable = false)
    private int currentGame = 1;

    @Column(name = "serving_side", nullable = false)
    private int servingSide = 1;

    @Column(name = "server_member_index", nullable = false)
    private int serverMemberIndex = 1;

    @Column(name = "receiver_member_index", nullable = false)
    private int receiverMemberIndex = 1;

    @Column(name = "interval_active", nullable = false)
    private boolean intervalActive;

    @Column(nullable = false, length = 32)
    private String status = "IN_PROGRESS";

    @Column(name = "winner_slot")
    private Integer winnerSlot;

    @Column(name = "shuttles_used", nullable = false)
    private int shuttlesUsed = 0;

    @Column(name = "started_at", nullable = false, updatable = false)
    private Instant startedAt = Instant.now();

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getOrganizationId() { return organizationId; }
    public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
    public UUID getTournamentId() { return tournamentId; }
    public void setTournamentId(UUID tournamentId) { this.tournamentId = tournamentId; }
    public UUID getMatchId() { return matchId; }
    public void setMatchId(UUID matchId) { this.matchId = matchId; }
    public UUID getScorerUserId() { return scorerUserId; }
    public void setScorerUserId(UUID scorerUserId) { this.scorerUserId = scorerUserId; }
    public long getVersion() { return version; }
    public void setVersion(long version) { this.version = version; }
    public int getBestOfGames() { return bestOfGames; }
    public void setBestOfGames(int bestOfGames) { this.bestOfGames = bestOfGames; }
    public int getPointsToWin() { return pointsToWin; }
    public void setPointsToWin(int pointsToWin) { this.pointsToWin = pointsToWin; }
    public int getCapPoints() { return capPoints; }
    public void setCapPoints(int capPoints) { this.capPoints = capPoints; }
    public boolean isWinByTwo() { return winByTwo; }
    public void setWinByTwo(boolean winByTwo) { this.winByTwo = winByTwo; }
    public int getIntervalAtPoints() { return intervalAtPoints; }
    public void setIntervalAtPoints(int intervalAtPoints) { this.intervalAtPoints = intervalAtPoints; }
    public boolean isDoubles() { return doubles; }
    public void setDoubles(boolean doubles) { this.doubles = doubles; }
    public int getCurrentGame() { return currentGame; }
    public void setCurrentGame(int currentGame) { this.currentGame = currentGame; }
    public int getServingSide() { return servingSide; }
    public void setServingSide(int servingSide) { this.servingSide = servingSide; }
    public int getServerMemberIndex() { return serverMemberIndex; }
    public void setServerMemberIndex(int serverMemberIndex) { this.serverMemberIndex = serverMemberIndex; }
    public int getReceiverMemberIndex() { return receiverMemberIndex; }
    public void setReceiverMemberIndex(int receiverMemberIndex) { this.receiverMemberIndex = receiverMemberIndex; }
    public boolean isIntervalActive() { return intervalActive; }
    public void setIntervalActive(boolean intervalActive) { this.intervalActive = intervalActive; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Integer getWinnerSlot() { return winnerSlot; }
    public void setWinnerSlot(Integer winnerSlot) { this.winnerSlot = winnerSlot; }
    public int getShuttlesUsed() { return shuttlesUsed; }
    public void setShuttlesUsed(int shuttlesUsed) { this.shuttlesUsed = Math.max(0, shuttlesUsed); }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

@Entity
@Table(name = "match_games")
class MatchGameEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "match_id", nullable = false)
    private UUID matchId;

    @Column(name = "game_number", nullable = false)
    private int gameNumber;

    @Column(name = "side1_points", nullable = false)
    private int side1Points;

    @Column(name = "side2_points", nullable = false)
    private int side2Points;

    @Column(name = "winner_slot")
    private Integer winnerSlot;

    @Column(name = "completed_at")
    private Instant completedAt;

    public UUID getId() { return id; }
    public UUID getMatchId() { return matchId; }
    public void setMatchId(UUID matchId) { this.matchId = matchId; }
    public int getGameNumber() { return gameNumber; }
    public void setGameNumber(int gameNumber) { this.gameNumber = gameNumber; }
    public int getSide1Points() { return side1Points; }
    public void setSide1Points(int side1Points) { this.side1Points = side1Points; }
    public int getSide2Points() { return side2Points; }
    public void setSide2Points(int side2Points) { this.side2Points = side2Points; }
    public Integer getWinnerSlot() { return winnerSlot; }
    public void setWinnerSlot(Integer winnerSlot) { this.winnerSlot = winnerSlot; }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
}

@Entity
@Table(name = "scoring_events")
class ScoringEventEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "match_id", nullable = false)
    private UUID matchId;

    @Column(name = "scoring_session_id", nullable = false)
    private UUID scoringSessionId;

    @Column(name = "client_event_id", nullable = false)
    private UUID clientEventId;

    @Column(name = "sequence_number", nullable = false)
    private long sequenceNumber;

    @Column(name = "command_type", nullable = false, length = 32)
    private String commandType;

    @Column
    private Integer side;

    @Column(name = "game_number", nullable = false)
    private int gameNumber;

    @Column(name = "side1_score", nullable = false)
    private int side1Score;

    @Column(name = "side2_score", nullable = false)
    private int side2Score;

    @Column(name = "serving_side", nullable = false)
    private int servingSide;

    @Column(name = "server_member_index", nullable = false)
    private int serverMemberIndex;

    @Column(name = "receiver_member_index", nullable = false)
    private int receiverMemberIndex;

    @Column(name = "actor_user_id")
    private UUID actorUserId;

    @Column(name = "payload_json")
    private String payloadJson;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getOrganizationId() { return organizationId; }
    public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
    public UUID getMatchId() { return matchId; }
    public void setMatchId(UUID matchId) { this.matchId = matchId; }
    public UUID getScoringSessionId() { return scoringSessionId; }
    public void setScoringSessionId(UUID scoringSessionId) { this.scoringSessionId = scoringSessionId; }
    public UUID getClientEventId() { return clientEventId; }
    public void setClientEventId(UUID clientEventId) { this.clientEventId = clientEventId; }
    public long getSequenceNumber() { return sequenceNumber; }
    public void setSequenceNumber(long sequenceNumber) { this.sequenceNumber = sequenceNumber; }
    public String getCommandType() { return commandType; }
    public void setCommandType(String commandType) { this.commandType = commandType; }
    public Integer getSide() { return side; }
    public void setSide(Integer side) { this.side = side; }
    public int getGameNumber() { return gameNumber; }
    public void setGameNumber(int gameNumber) { this.gameNumber = gameNumber; }
    public int getSide1Score() { return side1Score; }
    public void setSide1Score(int side1Score) { this.side1Score = side1Score; }
    public int getSide2Score() { return side2Score; }
    public void setSide2Score(int side2Score) { this.side2Score = side2Score; }
    public int getServingSide() { return servingSide; }
    public void setServingSide(int servingSide) { this.servingSide = servingSide; }
    public int getServerMemberIndex() { return serverMemberIndex; }
    public void setServerMemberIndex(int serverMemberIndex) { this.serverMemberIndex = serverMemberIndex; }
    public int getReceiverMemberIndex() { return receiverMemberIndex; }
    public void setReceiverMemberIndex(int receiverMemberIndex) { this.receiverMemberIndex = receiverMemberIndex; }
    public UUID getActorUserId() { return actorUserId; }
    public void setActorUserId(UUID actorUserId) { this.actorUserId = actorUserId; }
    public String getPayloadJson() { return payloadJson; }
    public void setPayloadJson(String payloadJson) { this.payloadJson = payloadJson; }
    public Instant getCreatedAt() { return createdAt; }
}

@Entity
@Table(name = "outbox_events")
class OutboxEventEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "aggregate_type", nullable = false, length = 48)
    private String aggregateType;

    @Column(name = "aggregate_id", nullable = false)
    private UUID aggregateId;

    @Column(nullable = false, length = 200)
    private String topic;

    @Column(name = "sequence_number", nullable = false)
    private long sequenceNumber;

    @Column(name = "payload_json", nullable = false)
    private String payloadJson;

    @Column(name = "published_at")
    private Instant publishedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getOrganizationId() { return organizationId; }
    public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
    public String getAggregateType() { return aggregateType; }
    public void setAggregateType(String aggregateType) { this.aggregateType = aggregateType; }
    public UUID getAggregateId() { return aggregateId; }
    public void setAggregateId(UUID aggregateId) { this.aggregateId = aggregateId; }
    public String getTopic() { return topic; }
    public void setTopic(String topic) { this.topic = topic; }
    public long getSequenceNumber() { return sequenceNumber; }
    public void setSequenceNumber(long sequenceNumber) { this.sequenceNumber = sequenceNumber; }
    public String getPayloadJson() { return payloadJson; }
    public void setPayloadJson(String payloadJson) { this.payloadJson = payloadJson; }
    public Instant getPublishedAt() { return publishedAt; }
    public void setPublishedAt(Instant publishedAt) { this.publishedAt = publishedAt; }
}
