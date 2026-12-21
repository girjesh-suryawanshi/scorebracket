package com.tournamentos.venues;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface VenueRepository extends JpaRepository<VenueEntity, UUID> {
    List<VenueEntity> findByOrganizationIdOrderByPrimaryDescNameAsc(UUID organizationId);
    Optional<VenueEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
    boolean existsByOrganizationIdAndNameIgnoreCase(UUID organizationId, String name);
}
