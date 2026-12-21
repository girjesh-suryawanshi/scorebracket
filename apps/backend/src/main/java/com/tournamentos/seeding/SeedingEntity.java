package com.tournamentos.seeding;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "seedings")
class SeedingEntity {

    @Id
    private UUID id;

    @Column(name = "category_id", nullable = false)
    private UUID categoryId;

    @Column(name = "registration_id", nullable = false)
    private UUID registrationId;

    @Column(name = "seed_number", nullable = false)
    private int seedNumber;

    @Column(name = "ranking_points", nullable = false)
    private int rankingPoints;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected SeedingEntity() {
    }

    SeedingEntity(UUID id, UUID categoryId, UUID registrationId, int seedNumber, int rankingPoints, Instant createdAt) {
        this.id = id;
        this.categoryId = categoryId;
        this.registrationId = registrationId;
        this.seedNumber = seedNumber;
        this.rankingPoints = rankingPoints;
        this.createdAt = createdAt;
    }

    UUID getId() { return id; }
    UUID getCategoryId() { return categoryId; }
    UUID getRegistrationId() { return registrationId; }
    int getSeedNumber() { return seedNumber; }
    int getRankingPoints() { return rankingPoints; }
}
