package com.tournamentos.scoring;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface ScoringSessionRepository extends JpaRepository<ScoringSessionEntity, UUID> {
    Optional<ScoringSessionEntity> findByMatchIdAndOrganizationId(UUID matchId, UUID organizationId);
    List<ScoringSessionEntity> findByTournamentIdAndOrganizationIdOrderByUpdatedAtDesc(UUID tournamentId, UUID organizationId);
}

interface MatchGameRepository extends JpaRepository<MatchGameEntity, UUID> {
    List<MatchGameEntity> findByMatchIdOrderByGameNumberAsc(UUID matchId);
    Optional<MatchGameEntity> findByMatchIdAndGameNumber(UUID matchId, int gameNumber);
}

interface ScoringEventRepository extends JpaRepository<ScoringEventEntity, UUID> {
    Optional<ScoringEventEntity> findByMatchIdAndClientEventId(UUID matchId, UUID clientEventId);
    List<ScoringEventEntity> findByMatchIdOrderBySequenceNumberAsc(UUID matchId);
}

interface OutboxEventRepository extends JpaRepository<OutboxEventEntity, UUID> {
}
