package com.tournamentos.matchops;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface MatchOperationRepository extends JpaRepository<MatchOperationEntity, UUID> {
    List<MatchOperationEntity> findByTournamentIdAndOrganizationId(UUID tournamentId, UUID organizationId);
    Optional<MatchOperationEntity> findByMatchIdAndOrganizationId(UUID matchId, UUID organizationId);
    List<MatchOperationEntity> findByCourtIdAndOrganizationId(UUID courtId, UUID organizationId);
}

interface MatchIncidentRepository extends JpaRepository<MatchIncidentEntity, UUID> {
    List<MatchIncidentEntity> findByTournamentIdAndOrganizationIdOrderByCreatedAtDesc(UUID tournamentId, UUID organizationId);
}

interface MatchExceptionalOutcomeRepository extends JpaRepository<MatchExceptionalOutcomeEntity, UUID> {
    Optional<MatchExceptionalOutcomeEntity> findByMatchIdAndOrganizationId(UUID matchId, UUID organizationId);
}
