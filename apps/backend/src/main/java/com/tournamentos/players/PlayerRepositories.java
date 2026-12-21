package com.tournamentos.players;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface PlayerRepository extends JpaRepository<PlayerEntity, UUID> {
    List<PlayerEntity> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);

    Optional<PlayerEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);

    Optional<PlayerEntity> findFirstByOrganizationIdAndEmailIgnoreCase(UUID organizationId, String email);

    long countByOrganizationId(UUID organizationId);
}

interface PlayerProfileRepository extends JpaRepository<PlayerProfileEntity, UUID> {
    Optional<PlayerProfileEntity> findByPlayerId(UUID playerId);
}

interface ConsentRecordRepository extends JpaRepository<ConsentRecordEntity, UUID> {
    List<ConsentRecordEntity> findByPlayerIdOrderByRecordedAtDesc(UUID playerId);

    boolean existsByPlayerIdAndAcceptedTrue(UUID playerId);
}
