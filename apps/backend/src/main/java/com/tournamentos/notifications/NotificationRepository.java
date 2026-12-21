package com.tournamentos.notifications;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface NotificationRepository extends JpaRepository<NotificationEntity, UUID> {

    @Query("""
            SELECT n FROM NotificationEntity n
            WHERE n.organizationId = :orgId
              AND (n.recipientUserId IS NULL OR n.recipientUserId = :userId)
            ORDER BY n.createdAt DESC
            """)
    List<NotificationEntity> findVisibleForUser(
            @Param("orgId") UUID orgId,
            @Param("userId") UUID userId,
            Pageable pageable
    );

    @Query("""
            SELECT COUNT(n) FROM NotificationEntity n
            WHERE n.organizationId = :orgId
              AND (n.recipientUserId IS NULL OR n.recipientUserId = :userId)
              AND n.readAt IS NULL
            """)
    long countUnreadForUser(@Param("orgId") UUID orgId, @Param("userId") UUID userId);

    Optional<NotificationEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
}
