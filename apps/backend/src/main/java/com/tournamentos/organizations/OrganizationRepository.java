package com.tournamentos.organizations;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

interface OrganizationRepository extends JpaRepository<OrganizationEntity, UUID> {
    boolean existsBySlug(String slug);

    Optional<OrganizationEntity> findBySlug(String slug);
}
