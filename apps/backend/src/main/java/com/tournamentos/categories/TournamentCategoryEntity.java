package com.tournamentos.categories;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "tournament_categories")
class TournamentCategoryEntity {

    @Id
    private UUID id;

    @Column(name = "tournament_id", nullable = false)
    private UUID tournamentId;

    @Column(nullable = false, length = 32)
    private String code;

    @Column(nullable = false, length = 140)
    private String name;

    @Column(nullable = false, length = 32)
    private String discipline;

    @Column(name = "match_format", nullable = false, length = 16)
    private String matchFormat;

    @Column(nullable = false, length = 24)
    private String gender;

    @Column(name = "age_group", nullable = false, length = 48)
    private String ageGroup;

    @Column(name = "draw_format", nullable = false, length = 48)
    private String drawFormat;

    @Column(name = "max_entries", nullable = false)
    private int maxEntries;

    @Column(name = "entry_fee_minor", nullable = false)
    private long entryFeeMinor;

    @Column(nullable = false, length = 8)
    private String currency;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected TournamentCategoryEntity() {
    }

    TournamentCategoryEntity(
            UUID id,
            UUID tournamentId,
            String code,
            String name,
            String discipline,
            String matchFormat,
            String gender,
            String ageGroup,
            String drawFormat,
            int maxEntries,
            long entryFeeMinor,
            String currency,
            String status,
            int sortOrder,
            Instant now
    ) {
        this.id = id;
        this.tournamentId = tournamentId;
        this.code = code;
        this.name = name;
        this.discipline = discipline;
        this.matchFormat = matchFormat;
        this.gender = gender;
        this.ageGroup = ageGroup;
        this.drawFormat = drawFormat;
        this.maxEntries = maxEntries;
        this.entryFeeMinor = entryFeeMinor;
        this.currency = currency;
        this.status = status;
        this.sortOrder = sortOrder;
        this.createdAt = now;
        this.updatedAt = now;
    }

    UUID getId() { return id; }
    UUID getTournamentId() { return tournamentId; }
    String getCode() { return code; }
    String getName() { return name; }
    String getDiscipline() { return discipline; }
    String getMatchFormat() { return matchFormat; }
    String getGender() { return gender; }
    String getAgeGroup() { return ageGroup; }
    String getDrawFormat() { return drawFormat; }
    int getMaxEntries() { return maxEntries; }
    long getEntryFeeMinor() { return entryFeeMinor; }
    String getCurrency() { return currency; }
    String getStatus() { return status; }
    int getSortOrder() { return sortOrder; }

    void update(
            String name,
            String discipline,
            String matchFormat,
            String gender,
            String ageGroup,
            String drawFormat,
            int maxEntries,
            long entryFeeMinor,
            String currency,
            String status,
            Instant now
    ) {
        this.name = name;
        this.discipline = discipline;
        this.matchFormat = matchFormat;
        this.gender = gender;
        this.ageGroup = ageGroup;
        this.drawFormat = drawFormat;
        this.maxEntries = maxEntries;
        this.entryFeeMinor = entryFeeMinor;
        this.currency = currency;
        this.status = status;
        this.updatedAt = now;
    }
}
