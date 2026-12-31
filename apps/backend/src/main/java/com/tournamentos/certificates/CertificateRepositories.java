package com.tournamentos.certificates;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface CertificateTemplateRepository extends JpaRepository<CertificateTemplateEntity, UUID> {
    List<CertificateTemplateEntity> findByTournamentIdAndOrganizationIdOrderByNameAsc(UUID tournamentId, UUID organizationId);
    List<CertificateTemplateEntity> findByOrganizationIdAndOrgReusableTrueOrderByUpdatedAtDesc(UUID organizationId);
    Optional<CertificateTemplateEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
}

interface CertificateRepository extends JpaRepository<CertificateEntity, UUID> {
    List<CertificateEntity> findByTournamentIdAndOrganizationIdOrderByIssuedAtDescIdAsc(UUID tournamentId, UUID organizationId);
    Optional<CertificateEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
    Optional<CertificateEntity> findByVerificationCodeIgnoreCase(String verificationCode);
    boolean existsByTournamentIdAndRegistrationIdAndAwardTitle(UUID tournamentId, UUID registrationId, String awardTitle);
}
