package com.tournamentos.courts;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

public final class CourtEntities {
    private CourtEntities() {}

    @Entity
    @Table(name = "courts")
    public static class CourtEntity {
        @Id
        @GeneratedValue(strategy = GenerationType.UUID)
        private UUID id;

        @Column(name = "organization_id", nullable = false)
        private UUID organizationId;

        @Column(name = "venue_id", nullable = false)
        private UUID venueId;

        @Column(nullable = false, length = 120)
        private String name;

        @Column(name = "court_number", nullable = false)
        private int courtNumber = 1;

        @Column(name = "hall_name", length = 120)
        private String hallName;

        @Column(name = "court_type", nullable = false, length = 32)
        private String courtType = "STANDARD";

        @Column(nullable = false, length = 32)
        private String status = "AVAILABLE";

        @Column(name = "created_at", nullable = false, updatable = false)
        private Instant createdAt = Instant.now();

        @Column(name = "updated_at", nullable = false)
        private Instant updatedAt = Instant.now();

        public UUID getId() { return id; }
        public UUID getOrganizationId() { return organizationId; }
        public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
        public UUID getVenueId() { return venueId; }
        public void setVenueId(UUID venueId) { this.venueId = venueId; }
        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
        public int getCourtNumber() { return courtNumber; }
        public void setCourtNumber(int courtNumber) { this.courtNumber = courtNumber; }
        public String getHallName() { return hallName; }
        public void setHallName(String hallName) { this.hallName = hallName; }
        public String getCourtType() { return courtType; }
        public void setCourtType(String courtType) { this.courtType = courtType; }
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
        public Instant getUpdatedAt() { return updatedAt; }
        public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
    }

    @Entity
    @Table(name = "court_availability")
    public static class CourtAvailabilityEntity {
        @Id
        @GeneratedValue(strategy = GenerationType.UUID)
        private UUID id;

        @Column(name = "court_id", nullable = false)
        private UUID courtId;

        @Column(name = "available_date", nullable = false)
        private LocalDate availableDate;

        @Column(name = "start_time", nullable = false)
        private LocalTime startTime;

        @Column(name = "end_time", nullable = false)
        private LocalTime endTime;

        @Column(length = 200)
        private String notes;

        public UUID getId() { return id; }
        public UUID getCourtId() { return courtId; }
        public void setCourtId(UUID courtId) { this.courtId = courtId; }
        public LocalDate getAvailableDate() { return availableDate; }
        public void setAvailableDate(LocalDate availableDate) { this.availableDate = availableDate; }
        public LocalTime getStartTime() { return startTime; }
        public void setStartTime(LocalTime startTime) { this.startTime = startTime; }
        public LocalTime getEndTime() { return endTime; }
        public void setEndTime(LocalTime endTime) { this.endTime = endTime; }
        public String getNotes() { return notes; }
        public void setNotes(String notes) { this.notes = notes; }
    }

    @Entity
    @Table(name = "court_blocks")
    public static class CourtBlockEntity {
        @Id
        @GeneratedValue(strategy = GenerationType.UUID)
        private UUID id;

        @Column(name = "organization_id", nullable = false)
        private UUID organizationId;

        @Column(name = "court_id", nullable = false)
        private UUID courtId;

        @Column(name = "tournament_id")
        private UUID tournamentId;

        @Column(nullable = false, length = 160)
        private String title;

        @Column(name = "block_type", nullable = false, length = 32)
        private String blockType = "BREAK";

        @Column(name = "block_start", nullable = false)
        private Instant blockStart;

        @Column(name = "block_end", nullable = false)
        private Instant blockEnd;

        public UUID getId() { return id; }
        public UUID getOrganizationId() { return organizationId; }
        public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
        public UUID getCourtId() { return courtId; }
        public void setCourtId(UUID courtId) { this.courtId = courtId; }
        public UUID getTournamentId() { return tournamentId; }
        public void setTournamentId(UUID tournamentId) { this.tournamentId = tournamentId; }
        public String getTitle() { return title; }
        public void setTitle(String title) { this.title = title; }
        public String getBlockType() { return blockType; }
        public void setBlockType(String blockType) { this.blockType = blockType; }
        public Instant getBlockStart() { return blockStart; }
        public void setBlockStart(Instant blockStart) { this.blockStart = blockStart; }
        public Instant getBlockEnd() { return blockEnd; }
        public void setBlockEnd(Instant blockEnd) { this.blockEnd = blockEnd; }
    }
}
