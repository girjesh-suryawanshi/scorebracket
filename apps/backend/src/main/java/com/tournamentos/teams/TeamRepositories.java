package com.tournamentos.teams;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface TeamRepository extends JpaRepository<TeamEntity, UUID> {
    Optional<TeamEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
}

interface TeamMemberRepository extends JpaRepository<TeamMemberEntity, UUID> {
    List<TeamMemberEntity> findByTeamId(UUID teamId);

    Optional<TeamMemberEntity> findByTeamIdAndRole(UUID teamId, String role);
}
