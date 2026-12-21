package com.tournamentos.registrations;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface RegistrationRepository extends JpaRepository<RegistrationEntity, UUID> {
    List<RegistrationEntity> findByTournamentIdOrderByCreatedAtDesc(UUID tournamentId);

    Optional<RegistrationEntity> findByIdAndOrganizationIdAndTournamentId(UUID id, UUID orgId, UUID tournamentId);
}

interface RegistrationParticipantRepository extends JpaRepository<RegistrationParticipantEntity, UUID> {
    List<RegistrationParticipantEntity> findByRegistrationId(UUID registrationId);

    boolean existsByCategoryIdAndPlayerIdAndActiveFlagTrue(UUID categoryId, UUID playerId);
}

interface EligibilityRecordRepository extends JpaRepository<EligibilityRecordEntity, UUID> {
    List<EligibilityRecordEntity> findByRegistrationId(UUID registrationId);
}

interface WaitlistEntryRepository extends JpaRepository<WaitlistEntryEntity, UUID> {
    Optional<WaitlistEntryEntity> findFirstByCategoryIdAndPromotedAtIsNullOrderByPositionSeqAsc(UUID categoryId);

    Optional<WaitlistEntryEntity> findByRegistrationId(UUID registrationId);

    long countByCategoryId(UUID categoryId);
}

interface CheckInRecordRepository extends JpaRepository<CheckInRecordEntity, UUID> {
    boolean existsByRegistrationId(UUID registrationId);
}
