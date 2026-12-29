package com.tournamentos.categories;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "category_rule_sets")
class CategoryRuleSetEntity {

    @Id
    private UUID id;

    @Column(name = "category_id", nullable = false, unique = true)
    private UUID categoryId;

    @Column(name = "source_rule_set_id")
    private UUID sourceRuleSetId;

    @Column(name = "best_of_games", nullable = false)
    private int bestOfGames;

    @Column(name = "points_to_win", nullable = false)
    private int pointsToWin;

    @Column(name = "cap_points", nullable = false)
    private int capPoints;

    @Column(name = "win_by_two", nullable = false)
    private boolean winByTwo;

    @Column(name = "seeded_slots", nullable = false)
    private int seededSlots;

    @Column(name = "walkover_grace_minutes", nullable = false)
    private int walkoverGraceMinutes;

    @Column(name = "rules_json", nullable = false, columnDefinition = "TEXT")
    private String rulesJson;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected CategoryRuleSetEntity() {
    }

    CategoryRuleSetEntity(
            UUID id,
            UUID categoryId,
            UUID sourceRuleSetId,
            int bestOfGames,
            int pointsToWin,
            int capPoints,
            boolean winByTwo,
            int seededSlots,
            int walkoverGraceMinutes,
            String rulesJson,
            Instant updatedAt
    ) {
        this.id = id;
        this.categoryId = categoryId;
        this.sourceRuleSetId = sourceRuleSetId;
        this.bestOfGames = bestOfGames;
        this.pointsToWin = pointsToWin;
        this.capPoints = capPoints;
        this.winByTwo = winByTwo;
        this.seededSlots = seededSlots;
        this.walkoverGraceMinutes = walkoverGraceMinutes;
        this.rulesJson = rulesJson;
        this.updatedAt = updatedAt;
    }

    UUID getId() { return id; }
    UUID getCategoryId() { return categoryId; }
    UUID getSourceRuleSetId() { return sourceRuleSetId; }
    int getBestOfGames() { return bestOfGames; }
    int getPointsToWin() { return pointsToWin; }
    int getCapPoints() { return capPoints; }
    boolean isWinByTwo() { return winByTwo; }
    int getSeededSlots() { return seededSlots; }
    int getWalkoverGraceMinutes() { return walkoverGraceMinutes; }
    String getRulesJson() { return rulesJson; }

    void update(int bestOfGames, int pointsToWin, int capPoints, boolean winByTwo, int seededSlots, int walkoverGraceMinutes, String rulesJson, Instant now) {
        this.bestOfGames = bestOfGames;
        this.pointsToWin = pointsToWin;
        this.capPoints = capPoints;
        this.winByTwo = winByTwo;
        this.seededSlots = seededSlots;
        this.walkoverGraceMinutes = walkoverGraceMinutes;
        this.rulesJson = rulesJson;
        this.updatedAt = now;
    }

    void applyTournamentPreset(
            UUID sourceRuleSetId,
            int bestOfGames,
            int pointsToWin,
            int capPoints,
            boolean winByTwo,
            int seededSlots,
            int walkoverGraceMinutes,
            String rulesJson,
            Instant now
    ) {
        this.sourceRuleSetId = sourceRuleSetId;
        this.bestOfGames = bestOfGames;
        this.pointsToWin = pointsToWin;
        this.capPoints = capPoints;
        this.winByTwo = winByTwo;
        this.seededSlots = seededSlots;
        this.walkoverGraceMinutes = walkoverGraceMinutes;
        this.rulesJson = rulesJson;
        this.updatedAt = now;
    }
}
