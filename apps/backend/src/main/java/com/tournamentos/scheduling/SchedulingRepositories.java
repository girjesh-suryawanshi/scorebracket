package com.tournamentos.scheduling;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface MatchScheduleRepository extends JpaRepository<SchedulingEntities.MatchScheduleEntity, UUID> {
    List<SchedulingEntities.MatchScheduleEntity> findByTournamentIdAndOrganizationIdOrderByScheduledStartAsc(UUID tournamentId, UUID organizationId);
    Optional<SchedulingEntities.MatchScheduleEntity> findByMatchIdAndOrganizationId(UUID matchId, UUID organizationId);
    void deleteByMatchIdAndOrganizationId(UUID matchId, UUID organizationId);
}

interface UmpireAssignmentRepository extends JpaRepository<SchedulingEntities.UmpireAssignmentEntity, UUID> {
    List<SchedulingEntities.UmpireAssignmentEntity> findByTournamentIdAndOrganizationId(UUID tournamentId, UUID organizationId);
    Optional<SchedulingEntities.UmpireAssignmentEntity> findByMatchIdAndOrganizationId(UUID matchId, UUID organizationId);
}

interface SchedulePublicationRepository extends JpaRepository<SchedulingEntities.SchedulePublicationEntity, UUID> {
    List<SchedulingEntities.SchedulePublicationEntity> findByTournamentIdAndOrganizationIdOrderByVersionNumberDesc(UUID tournamentId, UUID organizationId);
}
