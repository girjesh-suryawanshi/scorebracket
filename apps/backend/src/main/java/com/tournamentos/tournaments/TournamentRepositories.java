package com.tournamentos.tournaments;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface TournamentRepository extends JpaRepository<TournamentEntity, UUID> {
    List<TournamentEntity> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);

    Optional<TournamentEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);

    boolean existsBySlugIgnoreCase(String slug);

    boolean existsBySlugIgnoreCaseAndIdNot(String slug, UUID id);
}

interface TournamentStaffRepository extends JpaRepository<TournamentStaffEntity, UUID> {
    List<TournamentStaffEntity> findByTournamentIdOrderByCreatedAtAsc(UUID tournamentId);

    boolean existsByTournamentIdAndUserIdAndStaffRole(UUID tournamentId, UUID userId, String staffRole);

    Optional<TournamentStaffEntity> findByIdAndTournamentId(UUID id, UUID tournamentId);
}

interface TournamentStatusHistoryRepository extends JpaRepository<TournamentStatusHistoryEntity, UUID> {
    List<TournamentStatusHistoryEntity> findByTournamentIdOrderByChangedAtDesc(UUID tournamentId);
}
