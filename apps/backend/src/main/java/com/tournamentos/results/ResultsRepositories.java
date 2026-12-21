package com.tournamentos.results;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface CategoryFinalizationRepository extends JpaRepository<CategoryFinalizationEntity, UUID> {
    Optional<CategoryFinalizationEntity> findByCategoryIdAndOrganizationId(UUID categoryId, UUID organizationId);
    List<CategoryFinalizationEntity> findByTournamentIdAndOrganizationId(UUID tournamentId, UUID organizationId);
}

interface StandingRepository extends JpaRepository<StandingEntity, UUID> {
    List<StandingEntity> findByCategoryIdAndOrganizationIdOrderByRankPositionAsc(UUID categoryId, UUID organizationId);
    List<StandingEntity> findByTournamentIdAndOrganizationIdOrderByCategoryIdAscRankPositionAsc(UUID tournamentId, UUID organizationId);
    void deleteByCategoryIdAndOrganizationId(UUID categoryId, UUID organizationId);
}
