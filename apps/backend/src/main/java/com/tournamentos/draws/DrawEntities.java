package com.tournamentos.draws;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "competition_stages")
class CompetitionStageEntity {

    @Id
    private UUID id;

    @Column(name = "tournament_id", nullable = false)
    private UUID tournamentId;

    @Column(name = "category_id", nullable = false)
    private UUID categoryId;

    @Column(name = "stage_type", nullable = false, length = 32)
    private String stageType;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(name = "stage_order", nullable = false)
    private int stageOrder;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected CompetitionStageEntity() {
    }

    CompetitionStageEntity(UUID id, UUID tournamentId, UUID categoryId, String stageType, String name, int stageOrder, Instant createdAt) {
        this.id = id;
        this.tournamentId = tournamentId;
        this.categoryId = categoryId;
        this.stageType = stageType;
        this.name = name;
        this.stageOrder = stageOrder;
        this.createdAt = createdAt;
    }

    UUID getId() { return id; }
    String getStageType() { return stageType; }
    String getName() { return name; }
}

@Entity
@Table(name = "competition_groups")
class CompetitionGroupEntity {

    @Id
    private UUID id;

    @Column(name = "stage_id", nullable = false)
    private UUID stageId;

    @Column(name = "category_id", nullable = false)
    private UUID categoryId;

    @Column(name = "group_code", nullable = false, length = 16)
    private String groupCode;

    @Column(nullable = false, length = 64)
    private String name;

    @Column(name = "advancing_top", nullable = false)
    private int advancingTop;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected CompetitionGroupEntity() {
    }

    CompetitionGroupEntity(UUID id, UUID stageId, UUID categoryId, String groupCode, String name, int advancingTop, Instant createdAt) {
        this.id = id;
        this.stageId = stageId;
        this.categoryId = categoryId;
        this.groupCode = groupCode;
        this.name = name;
        this.advancingTop = advancingTop;
        this.createdAt = createdAt;
    }

    UUID getId() { return id; }
    String getGroupCode() { return groupCode; }
    String getName() { return name; }
    int getAdvancingTop() { return advancingTop; }
}

@Entity
@Table(name = "group_memberships")
class GroupMembershipEntity {

    @Id
    private UUID id;

    @Column(name = "group_id", nullable = false)
    private UUID groupId;

    @Column(name = "registration_id", nullable = false)
    private UUID registrationId;

    @Column(name = "position_order", nullable = false)
    private int positionOrder;

    protected GroupMembershipEntity() {
    }

    GroupMembershipEntity(UUID id, UUID groupId, UUID registrationId, int positionOrder) {
        this.id = id;
        this.groupId = groupId;
        this.registrationId = registrationId;
        this.positionOrder = positionOrder;
    }

    UUID getGroupId() { return groupId; }
    UUID getRegistrationId() { return registrationId; }
    int getPositionOrder() { return positionOrder; }
}

@Entity
@Table(name = "draws")
class DrawEntity {

    @Id
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "tournament_id", nullable = false)
    private UUID tournamentId;

    @Column(name = "category_id", nullable = false, unique = true)
    private UUID categoryId;

    @Column(nullable = false, length = 48)
    private String format;

    @Column(name = "bracket_size", nullable = false)
    private int bracketSize;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "current_version_id")
    private UUID currentVersionId;

    @Column(name = "published_at")
    private Instant publishedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected DrawEntity() {
    }

    DrawEntity(UUID id, UUID organizationId, UUID tournamentId, UUID categoryId, String format, int bracketSize, UUID currentVersionId, Instant now) {
        this.id = id;
        this.organizationId = organizationId;
        this.tournamentId = tournamentId;
        this.categoryId = categoryId;
        this.format = format;
        this.bracketSize = bracketSize;
        this.status = "DRAFT";
        this.currentVersionId = currentVersionId;
        this.createdAt = now;
        this.updatedAt = now;
    }

    UUID getId() { return id; }
    UUID getOrganizationId() { return organizationId; }
    UUID getTournamentId() { return tournamentId; }
    UUID getCategoryId() { return categoryId; }
    String getFormat() { return format; }
    int getBracketSize() { return bracketSize; }
    String getStatus() { return status; }
    UUID getCurrentVersionId() { return currentVersionId; }
    Instant getPublishedAt() { return publishedAt; }

    void updateDraftVersion(String format, int bracketSize, UUID versionId, Instant now) {
        this.format = format;
        this.bracketSize = bracketSize;
        this.currentVersionId = versionId;
        this.status = "DRAFT";
        this.publishedAt = null;
        this.updatedAt = now;
    }

    void publish(Instant at) {
        this.status = "PUBLISHED";
        this.publishedAt = at;
        this.updatedAt = at;
    }

    void unlock(Instant at) {
        this.status = "DRAFT";
        this.updatedAt = at;
    }
}

@Entity
@Table(name = "draw_revisions")
class DrawRevisionEntity {

    @Id
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "tournament_id", nullable = false)
    private UUID tournamentId;

    @Column(name = "category_id", nullable = false)
    private UUID categoryId;

    @Column(name = "draw_id", nullable = false)
    private UUID drawId;

    @Column(name = "revision_number", nullable = false)
    private int revisionNumber;

    @Column(nullable = false, length = 48)
    private String action;

    @Column(name = "was_published", nullable = false)
    private boolean wasPublished;

    @Column(columnDefinition = "TEXT")
    private String reason;

    @Column(columnDefinition = "TEXT")
    private String summary;

    @Column(name = "snapshot_json", columnDefinition = "TEXT")
    private String snapshotJson;

    @Column(name = "actor_user_id")
    private UUID actorUserId;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected DrawRevisionEntity() {
    }

    DrawRevisionEntity(
            UUID id,
            UUID organizationId,
            UUID tournamentId,
            UUID categoryId,
            UUID drawId,
            int revisionNumber,
            String action,
            boolean wasPublished,
            String reason,
            String summary,
            String snapshotJson,
            UUID actorUserId,
            Instant createdAt
    ) {
        this.id = id;
        this.organizationId = organizationId;
        this.tournamentId = tournamentId;
        this.categoryId = categoryId;
        this.drawId = drawId;
        this.revisionNumber = revisionNumber;
        this.action = action;
        this.wasPublished = wasPublished;
        this.reason = reason;
        this.summary = summary;
        this.snapshotJson = snapshotJson;
        this.actorUserId = actorUserId;
        this.createdAt = createdAt;
    }

    UUID getId() { return id; }
    int getRevisionNumber() { return revisionNumber; }
    String getAction() { return action; }
    boolean isWasPublished() { return wasPublished; }
    String getReason() { return reason; }
    String getSummary() { return summary; }
    UUID getActorUserId() { return actorUserId; }
    Instant getCreatedAt() { return createdAt; }
}

@Entity
@Table(name = "draw_versions")
class DrawVersionEntity {

    @Id
    private UUID id;

    @Column(name = "draw_id", nullable = false)
    private UUID drawId;

    @Column(name = "version_number", nullable = false)
    private int versionNumber;

    @Column(name = "algorithm_version", nullable = false, length = 48)
    private String algorithmVersion;

    @Column(name = "inputs_hash", nullable = false, length = 64)
    private String inputsHash;

    @Column(name = "random_seed", nullable = false)
    private long randomSeed;

    @Column(name = "validation_passed", nullable = false)
    private boolean validationPassed;

    @Column(name = "created_by_user_id")
    private UUID createdByUserId;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected DrawVersionEntity() {
    }

    DrawVersionEntity(UUID id, UUID drawId, int versionNumber, String algorithmVersion, String inputsHash, long randomSeed, boolean validationPassed, UUID createdByUserId, Instant createdAt) {
        this.id = id;
        this.drawId = drawId;
        this.versionNumber = versionNumber;
        this.algorithmVersion = algorithmVersion;
        this.inputsHash = inputsHash;
        this.randomSeed = randomSeed;
        this.validationPassed = validationPassed;
        this.createdByUserId = createdByUserId;
        this.createdAt = createdAt;
    }

    UUID getId() { return id; }
    int getVersionNumber() { return versionNumber; }
    String getAlgorithmVersion() { return algorithmVersion; }
    String getInputsHash() { return inputsHash; }
    long getRandomSeed() { return randomSeed; }
    boolean isValidationPassed() { return validationPassed; }
    Instant getCreatedAt() { return createdAt; }
}

@Entity
@Table(name = "matches")
class MatchEntity {

    @Id
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "tournament_id", nullable = false)
    private UUID tournamentId;

    @Column(name = "category_id", nullable = false)
    private UUID categoryId;

    @Column(name = "draw_version_id", nullable = false)
    private UUID drawVersionId;

    @Column(name = "stage_id")
    private UUID stageId;

    @Column(name = "group_id")
    private UUID groupId;

    @Column(name = "match_code", nullable = false, length = 48)
    private String matchCode;

    @Column(name = "round_number", nullable = false)
    private int roundNumber;

    @Column(name = "round_name", nullable = false, length = 64)
    private String roundName;

    @Column(name = "match_order", nullable = false)
    private int matchOrder;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "winner_slot")
    private Integer winnerSlot;

    @Column(name = "bracket_stage", nullable = false, length = 24)
    private String bracketStage = "MAIN";

    @Column(name = "winner_registration_id")
    private UUID winnerRegistrationId;

    @Column(name = "score_summary", length = 120)
    private String scoreSummary;

    @Column(name = "is_bye", nullable = false)
    private boolean bye;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected MatchEntity() {
    }

    MatchEntity(UUID id, UUID organizationId, UUID tournamentId, UUID categoryId, UUID drawVersionId, UUID stageId, UUID groupId, String matchCode, int roundNumber, String roundName, int matchOrder, String status, boolean bye, Instant now) {
        this.id = id;
        this.organizationId = organizationId;
        this.tournamentId = tournamentId;
        this.categoryId = categoryId;
        this.drawVersionId = drawVersionId;
        this.stageId = stageId;
        this.groupId = groupId;
        this.matchCode = matchCode;
        this.roundNumber = roundNumber;
        this.roundName = roundName;
        this.matchOrder = matchOrder;
        this.status = status;
        this.bye = bye;
        this.createdAt = now;
        this.updatedAt = now;
    }

    UUID getId() { return id; }
    UUID getOrganizationId() { return organizationId; }
    UUID getTournamentId() { return tournamentId; }
    UUID getCategoryId() { return categoryId; }
    UUID getDrawVersionId() { return drawVersionId; }
    UUID getGroupId() { return groupId; }
    String getMatchCode() { return matchCode; }
    int getRoundNumber() { return roundNumber; }
    String getRoundName() { return roundName; }
    int getMatchOrder() { return matchOrder; }
    String getStatus() { return status; }
    Integer getWinnerSlot() { return winnerSlot; }
    UUID getWinnerRegistrationId() { return winnerRegistrationId; }
    String getScoreSummary() { return scoreSummary; }
    String getBracketStage() { return bracketStage; }
    boolean isBye() { return bye; }

    void setBracketStage(String bracketStage) {
        this.bracketStage = bracketStage != null ? bracketStage : "MAIN";
    }

    void complete(Integer winnerSlot, UUID winnerRegId, String scoreSummary, Instant at) {
        this.status = "COMPLETED";
        this.winnerSlot = winnerSlot;
        this.winnerRegistrationId = winnerRegId;
        this.scoreSummary = scoreSummary;
        this.completedAt = at;
        this.updatedAt = at;
    }

    void markReadyIfBothAssigned(Instant at) {
        if ("PENDING".equals(this.status)) {
            this.status = "READY";
            this.updatedAt = at;
        }
    }

    void resetForDraftEdit(boolean bye, String nextStatus, Instant at) {
        this.bye = bye;
        this.status = nextStatus;
        this.winnerSlot = null;
        this.winnerRegistrationId = null;
        this.scoreSummary = null;
        this.completedAt = null;
        this.updatedAt = at;
    }
}

@Entity
@Table(name = "match_participants")
class MatchParticipantEntity {

    @Id
    private UUID id;

    @Column(name = "match_id", nullable = false)
    private UUID matchId;

    @Column(name = "slot_number", nullable = false)
    private int slotNumber;

    @Column(name = "registration_id")
    private UUID registrationId;

    @Column(name = "display_name", nullable = false, length = 200)
    private String displayName;

    @Column(name = "seed_number")
    private Integer seedNumber;

    @Column(name = "is_bye", nullable = false)
    private boolean bye;

    protected MatchParticipantEntity() {
    }

    MatchParticipantEntity(UUID id, UUID matchId, int slotNumber, UUID registrationId, String displayName, Integer seedNumber, boolean bye) {
        this.id = id;
        this.matchId = matchId;
        this.slotNumber = slotNumber;
        this.registrationId = registrationId;
        this.displayName = displayName;
        this.seedNumber = seedNumber;
        this.bye = bye;
    }

    UUID getId() { return id; }
    UUID getMatchId() { return matchId; }
    int getSlotNumber() { return slotNumber; }
    UUID getRegistrationId() { return registrationId; }
    String getDisplayName() { return displayName; }
    Integer getSeedNumber() { return seedNumber; }
    boolean isBye() { return bye; }

    void assign(UUID registrationId, String displayName, Integer seedNumber, boolean bye) {
        this.registrationId = registrationId;
        this.displayName = displayName;
        this.seedNumber = seedNumber;
        this.bye = bye;
    }
}

@Entity
@Table(name = "match_dependencies")
class MatchDependencyEntity {

    @Id
    private UUID id;

    @Column(name = "source_match_id", nullable = false)
    private UUID sourceMatchId;

    @Column(name = "target_match_id", nullable = false)
    private UUID targetMatchId;

    @Column(name = "target_slot", nullable = false)
    private int targetSlot;

    @Column(name = "outcome_type", nullable = false, length = 32)
    private String outcomeType;

    @Column(name = "propagated_at")
    private Instant propagatedAt;

    protected MatchDependencyEntity() {
    }

    MatchDependencyEntity(UUID id, UUID sourceMatchId, UUID targetMatchId, int targetSlot) {
        this.id = id;
        this.sourceMatchId = sourceMatchId;
        this.targetMatchId = targetMatchId;
        this.targetSlot = targetSlot;
        this.outcomeType = "WINNER";
    }

    UUID getSourceMatchId() { return sourceMatchId; }
    UUID getTargetMatchId() { return targetMatchId; }
    int getTargetSlot() { return targetSlot; }
    Instant getPropagatedAt() { return propagatedAt; }
    void markPropagated(Instant at) { this.propagatedAt = at; }
    void clearPropagated() { this.propagatedAt = null; }
}
