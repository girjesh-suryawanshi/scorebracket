package com.tournamentos.categories;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface TournamentCategoryRepository extends JpaRepository<TournamentCategoryEntity, UUID> {
    List<TournamentCategoryEntity> findByTournamentIdOrderBySortOrderAscCreatedAtAsc(UUID tournamentId);

    boolean existsByTournamentIdAndCodeIgnoreCase(UUID tournamentId, String code);

    long countByTournamentIdAndStatus(UUID tournamentId, String status);

    Optional<TournamentCategoryEntity> findByIdAndTournamentId(UUID id, UUID tournamentId);
}

interface CategoryRuleSetRepository extends JpaRepository<CategoryRuleSetEntity, UUID> {
    Optional<CategoryRuleSetEntity> findByCategoryId(UUID categoryId);
}
