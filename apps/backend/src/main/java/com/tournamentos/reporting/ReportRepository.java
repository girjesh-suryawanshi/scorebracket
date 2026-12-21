package com.tournamentos.reporting;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface ReportJobRepository extends JpaRepository<ReportJobEntity, UUID> {
    List<ReportJobEntity> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
    Optional<ReportJobEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
}
