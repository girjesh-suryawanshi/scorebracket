package com.tournamentos.scheduling;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

public final class SchedulingEntities {
    private SchedulingEntities() {}

    @Entity
    @Table(name = "match_schedules")
    public static class MatchScheduleEntity {
        @Id
        @GeneratedValue(strategy = GenerationType.UUID)
        private UUID id;

        @Column(name = "organization_id", nullable = false)
        private UUID organizationId;

        @Column(name = "tournament_id", nullable = false)
        private UUID tournamentId;

        @Column(name = "match_id", nullable = false, unique = true)
        private UUID matchId;

        @Column(name = "venue_id", nullable = false)
        private UUID venueId;

        @Column(name = "court_id", nullable = false)
        private UUID courtId;

        @Column(name = "scheduled_start", nullable = false)
        private Instant scheduledStart;

        @Column(name = "scheduled_end", nullable = false)
        private Instant scheduledEnd;

        @Column(name = "schedule_version", nullable = false)
        private int scheduleVersion = 1;

        @Column(nullable = false, length = 32)
        private String status = "DRAFT";

        @Column(name = "published_at")
        private Instant publishedAt;

        @Column(name = "created_by_user_id")
        private UUID createdByUserId;

        @Column(name = "created_at", nullable = false, updatable = false)
        private Instant createdAt = Instant.now();

        @Column(name = "updated_at", nullable = false)
        private Instant updatedAt = Instant.now();

        public UUID getId() { return id; }
        public UUID getOrganizationId() { return organizationId; }
        public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
        public UUID getTournamentId() { return tournamentId; }
        public void setTournamentId(UUID tournamentId) { this.tournamentId = tournamentId; }
        public UUID getMatchId() { return matchId; }
        public void setMatchId(UUID matchId) { this.matchId = matchId; }
        public UUID getVenueId() { return venueId; }
        public void setVenueId(UUID venueId) { this.venueId = venueId; }
        public UUID getCourtId() { return courtId; }
        public void setCourtId(UUID courtId) { this.courtId = courtId; }
        public Instant getScheduledStart() { return scheduledStart; }
        public void setScheduledStart(Instant scheduledStart) { this.scheduledStart = scheduledStart; }
        public Instant getScheduledEnd() { return scheduledEnd; }
        public void setScheduledEnd(Instant scheduledEnd) { this.scheduledEnd = scheduledEnd; }
        public int getScheduleVersion() { return scheduleVersion; }
        public void setScheduleVersion(int scheduleVersion) { this.scheduleVersion = scheduleVersion; }
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
        public Instant getPublishedAt() { return publishedAt; }
        public void setPublishedAt(Instant publishedAt) { this.publishedAt = publishedAt; }
        public UUID getCreatedByUserId() { return createdByUserId; }
        public void setCreatedByUserId(UUID createdByUserId) { this.createdByUserId = createdByUserId; }
        public Instant getUpdatedAt() { return updatedAt; }
        public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
    }

    @Entity
    @Table(name = "umpire_assignments")
    public static class UmpireAssignmentEntity {
        @Id
        @GeneratedValue(strategy = GenerationType.UUID)
        private UUID id;

        @Column(name = "organization_id", nullable = false)
        private UUID organizationId;

        @Column(name = "tournament_id", nullable = false)
        private UUID tournamentId;

        @Column(name = "match_id", nullable = false, unique = true)
        private UUID matchId;

        @Column(name = "user_id")
        private UUID userId;

        @Column(name = "umpire_name", nullable = false, length = 140)
        private String umpireName;

        @Column(name = "assigned_at", nullable = false)
        private Instant assignedAt = Instant.now();

        public UUID getId() { return id; }
        public UUID getOrganizationId() { return organizationId; }
        public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
        public UUID getTournamentId() { return tournamentId; }
        public void setTournamentId(UUID tournamentId) { this.tournamentId = tournamentId; }
        public UUID getMatchId() { return matchId; }
        public void setMatchId(UUID matchId) { this.matchId = matchId; }
        public UUID getUserId() { return userId; }
        public void setUserId(UUID userId) { this.userId = userId; }
        public String getUmpireName() { return umpireName; }
        public void setUmpireName(String umpireName) { this.umpireName = umpireName; }
        public Instant getAssignedAt() { return assignedAt; }
        public void setAssignedAt(Instant assignedAt) { this.assignedAt = assignedAt; }
    }

    @Entity
    @Table(name = "schedule_publications")
    public static class SchedulePublicationEntity {
        @Id
        @GeneratedValue(strategy = GenerationType.UUID)
        private UUID id;

        @Column(name = "organization_id", nullable = false)
        private UUID organizationId;

        @Column(name = "tournament_id", nullable = false)
        private UUID tournamentId;

        @Column(name = "version_number", nullable = false)
        private int versionNumber;

        @Column(name = "scheduled_count", nullable = false)
        private int scheduledCount;

        @Column(name = "published_by_user_id")
        private UUID publishedByUserId;

        @Column(name = "published_at", nullable = false)
        private Instant publishedAt = Instant.now();

        public UUID getId() { return id; }
        public UUID getOrganizationId() { return organizationId; }
        public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
        public UUID getTournamentId() { return tournamentId; }
        public void setTournamentId(UUID tournamentId) { this.tournamentId = tournamentId; }
        public int getVersionNumber() { return versionNumber; }
        public void setVersionNumber(int versionNumber) { this.versionNumber = versionNumber; }
        public int getScheduledCount() { return scheduledCount; }
        public void setScheduledCount(int scheduledCount) { this.scheduledCount = scheduledCount; }
        public UUID getPublishedByUserId() { return publishedByUserId; }
        public void setPublishedByUserId(UUID publishedByUserId) { this.publishedByUserId = publishedByUserId; }
        public Instant getPublishedAt() { return publishedAt; }
    }
}
