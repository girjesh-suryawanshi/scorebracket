package com.tournamentos.payments;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface PaymentOrderRepository extends JpaRepository<PaymentOrderEntity, UUID> {
    List<PaymentOrderEntity> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);

    Optional<PaymentOrderEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);

    Optional<PaymentOrderEntity> findByGatewayOrderId(String gatewayOrderId);
}

interface PaymentTransactionRepository extends JpaRepository<PaymentTransactionEntity, UUID> {
    List<PaymentTransactionEntity> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);

    boolean existsByGatewayPaymentId(String gatewayPaymentId);
}

interface PaymentWebhookEventRepository extends JpaRepository<PaymentWebhookEventEntity, UUID> {
    boolean existsByEventId(String eventId);
}

interface RefundRepository extends JpaRepository<RefundEntity, UUID> {
    List<RefundEntity> findByPaymentOrderId(UUID paymentOrderId);

    List<RefundEntity> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
}

interface FinancialLedgerRepository extends JpaRepository<FinancialLedgerEntryEntity, UUID> {
    List<FinancialLedgerEntryEntity> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);

    List<FinancialLedgerEntryEntity> findByOrganizationIdAndLedgerDomainOrderByCreatedAtDesc(UUID organizationId, String ledgerDomain);
}
