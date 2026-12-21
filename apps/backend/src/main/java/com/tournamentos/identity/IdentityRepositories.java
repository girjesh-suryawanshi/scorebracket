package com.tournamentos.identity;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface UserRepository extends JpaRepository<UserEntity, UUID> {
    @Query("SELECT u FROM UserEntity u WHERE LOWER(u.email) = LOWER(:email)")
    Optional<UserEntity> findByEmailIgnoreCase(@Param("email") String email);
}

interface MembershipRepository extends JpaRepository<MembershipEntity, UUID> {
    List<MembershipEntity> findByUserIdAndStatusOrderByCreatedAtAsc(UUID userId, String status);

    List<MembershipEntity> findByOrganizationIdAndStatusOrderByCreatedAtAsc(UUID organizationId, String status);

    Optional<MembershipEntity> findByOrganizationIdAndUserIdAndStatus(UUID organizationId, UUID userId, String status);

    long countByOrganizationIdAndRoleIdAndStatus(UUID organizationId, UUID roleId, String status);
}

interface SessionRepository extends JpaRepository<SessionEntity, UUID> {
    Optional<SessionEntity> findByTokenHash(String tokenHash);

    @Modifying
    @Query("UPDATE SessionEntity s SET s.revokedAt = :now WHERE s.userId = :userId AND s.revokedAt IS NULL")
    int revokeAllActiveByUserId(@Param("userId") UUID userId, @Param("now") Instant now);
}

interface VerificationTokenRepository extends JpaRepository<VerificationTokenEntity, UUID> {
    Optional<VerificationTokenEntity> findByTokenHashAndPurpose(String tokenHash, String purpose);
}
