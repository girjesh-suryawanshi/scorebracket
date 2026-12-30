package com.tournamentos.players;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface PlayerRepository extends JpaRepository<PlayerEntity, UUID> {
    List<PlayerEntity> findByOrganizationIdAndDeletedAtIsNullOrderByCreatedAtDesc(UUID organizationId);

    Optional<PlayerEntity> findByIdAndOrganizationIdAndDeletedAtIsNull(UUID id, UUID organizationId);

    Optional<PlayerEntity> findFirstByOrganizationIdAndEmailIgnoreCaseAndDeletedAtIsNull(UUID organizationId, String email);

    long countByOrganizationIdAndDeletedAtIsNull(UUID organizationId);
}

interface PlayerProfileRepository extends JpaRepository<PlayerProfileEntity, UUID> {
    Optional<PlayerProfileEntity> findByPlayerId(UUID playerId);
}

interface ConsentRecordRepository extends JpaRepository<ConsentRecordEntity, UUID> {
    List<ConsentRecordEntity> findByPlayerIdOrderByRecordedAtDesc(UUID playerId);

    boolean existsByPlayerIdAndAcceptedTrue(UUID playerId);
}
