package com.tournamentos.subscriptions;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface SubscriptionPlanRepository extends JpaRepository<SubscriptionPlanEntity, UUID> {
    List<SubscriptionPlanEntity> findByActiveTrueAndPublicPlanTrueOrderBySortOrderAsc();
    Optional<SubscriptionPlanEntity> findByCodeAndActiveTrue(String code);
}

interface PlanEntitlementRepository extends JpaRepository<PlanEntitlementEntity, UUID> {
    List<PlanEntitlementEntity> findByPlanId(UUID planId);
    Optional<PlanEntitlementEntity> findByPlanIdAndEntitlementKey(UUID planId, String entitlementKey);
}

interface SubscriptionRepository extends JpaRepository<SubscriptionEntity, UUID> {
    Optional<SubscriptionEntity> findTopByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM SubscriptionEntity s WHERE s.organizationId = :orgId ORDER BY s.createdAt DESC LIMIT 1")
    Optional<SubscriptionEntity> findLatestForUpdate(@Param("orgId") UUID orgId);

    boolean existsByOrganizationIdAndStatus(UUID organizationId, String status);

    List<SubscriptionEntity> findByStatusInAndCurrentPeriodEndBefore(List<String> statuses, Instant cutoff);
    List<SubscriptionEntity> findByStatusAndGraceEndsAtBefore(String status, Instant cutoff);
}

interface SubscriptionUsageRepository extends JpaRepository<SubscriptionUsageEntity, UUID> {
    List<SubscriptionUsageEntity> findBySubscriptionId(UUID subscriptionId);
    Optional<SubscriptionUsageEntity> findBySubscriptionIdAndMetricKeyAndPeriodStart(
            UUID subscriptionId, String metricKey, Instant periodStart);
}

interface SubscriptionInvoiceRepository extends JpaRepository<SubscriptionInvoiceEntity, UUID> {
    List<SubscriptionInvoiceEntity> findByOrganizationIdOrderByIssuedAtDesc(UUID organizationId);
}
