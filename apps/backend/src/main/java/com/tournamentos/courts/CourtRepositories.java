package com.tournamentos.courts;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface CourtRepository extends JpaRepository<CourtEntities.CourtEntity, UUID> {
    List<CourtEntities.CourtEntity> findByOrganizationIdOrderByCourtNumberAscNameAsc(UUID organizationId);
    List<CourtEntities.CourtEntity> findByVenueIdAndOrganizationIdOrderByCourtNumberAscNameAsc(UUID venueId, UUID organizationId);
    Optional<CourtEntities.CourtEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
    boolean existsByVenueIdAndNameIgnoreCase(UUID venueId, String name);
}

interface CourtAvailabilityRepository extends JpaRepository<CourtEntities.CourtAvailabilityEntity, UUID> {
    List<CourtEntities.CourtAvailabilityEntity> findByCourtIdOrderByAvailableDateAscStartTimeAsc(UUID courtId);
}

interface CourtBlockRepository extends JpaRepository<CourtEntities.CourtBlockEntity, UUID> {
    List<CourtEntities.CourtBlockEntity> findByOrganizationIdOrderByBlockStartAsc(UUID organizationId);
    List<CourtEntities.CourtBlockEntity> findByCourtIdAndBlockEndAfterAndBlockStartBefore(UUID courtId, Instant start, Instant end);
}
