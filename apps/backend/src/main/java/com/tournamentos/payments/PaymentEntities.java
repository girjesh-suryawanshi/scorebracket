package com.tournamentos.payments;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "payment_orders")
class PaymentOrderEntity {

    @Id
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(nullable = false, length = 32)
    private String domain;

    @Column(name = "reference_type", nullable = false, length = 48)
    private String referenceType;

    @Column(name = "reference_id", nullable = false)
    private UUID referenceId;

    @Column(name = "tournament_id")
    private UUID tournamentId;

    @Column(name = "payer_name", length = 140)
    private String payerName;

    @Column(name = "payer_email", length = 180)
    private String payerEmail;

    @Column(name = "amount_minor", nullable = false)
    private long amountMinor;

    @Column(nullable = false, length = 8)
    private String currency;

    @Column(name = "gateway_provider", nullable = false, length = 32)
    private String gatewayProvider;

    @Column(name = "gateway_order_id", nullable = false, unique = true, length = 128)
    private String gatewayOrderId;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "expires_at")
    private Instant expiresAt;

    @Column(name = "paid_at")
    private Instant paidAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected PaymentOrderEntity() {
    }

    PaymentOrderEntity(
            UUID id,
            UUID organizationId,
            String domain,
            String referenceType,
            UUID referenceId,
            UUID tournamentId,
            String payerName,
            String payerEmail,
            long amountMinor,
            String currency,
            String gatewayProvider,
            String gatewayOrderId,
            Instant expiresAt,
            Instant now
    ) {
        this.id = id;
        this.organizationId = organizationId;
        this.domain = domain;
        this.referenceType = referenceType;
        this.referenceId = referenceId;
        this.tournamentId = tournamentId;
        this.payerName = payerName;
        this.payerEmail = payerEmail;
        this.amountMinor = amountMinor;
        this.currency = currency;
        this.gatewayProvider = gatewayProvider;
        this.gatewayOrderId = gatewayOrderId;
        this.status = "CREATED";
        this.expiresAt = expiresAt;
        this.createdAt = now;
        this.updatedAt = now;
    }

    UUID getId() { return id; }
    UUID getOrganizationId() { return organizationId; }
    String getDomain() { return domain; }
    String getReferenceType() { return referenceType; }
    UUID getReferenceId() { return referenceId; }
    UUID getTournamentId() { return tournamentId; }
    String getPayerName() { return payerName; }
    String getPayerEmail() { return payerEmail; }
    long getAmountMinor() { return amountMinor; }
    String getCurrency() { return currency; }
    String getGatewayProvider() { return gatewayProvider; }
    String getGatewayOrderId() { return gatewayOrderId; }
    String getStatus() { return status; }
    Instant getExpiresAt() { return expiresAt; }
    Instant getPaidAt() { return paidAt; }
    Instant getCreatedAt() { return createdAt; }

    void markPaid(Instant at) {
        this.status = "PAID";
        this.paidAt = at;
        this.updatedAt = at;
    }

    void markFailed(Instant at) {
        this.status = "FAILED";
        this.updatedAt = at;
    }

    void markRefunded(Instant at) {
        this.status = "REFUNDED";
        this.updatedAt = at;
    }
}

@Entity
@Table(name = "payment_transactions")
class PaymentTransactionEntity {

    @Id
    private UUID id;

    @Column(name = "payment_order_id", nullable = false)
    private UUID paymentOrderId;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "gateway_payment_id", unique = true, length = 128)
    private String gatewayPaymentId;

    @Column(name = "payment_method", nullable = false, length = 48)
    private String paymentMethod;

    @Column(name = "amount_minor", nullable = false)
    private long amountMinor;

    @Column(nullable = false, length = 8)
    private String currency;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "verified_signature", nullable = false)
    private boolean verifiedSignature;

    @Column(name = "failure_reason", length = 255)
    private String failureReason;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected PaymentTransactionEntity() {
    }

    PaymentTransactionEntity(
            UUID id, UUID paymentOrderId, UUID organizationId, String gatewayPaymentId,
            String paymentMethod, long amountMinor, String currency, String status,
            boolean verifiedSignature, String failureReason, Instant createdAt
    ) {
        this.id = id;
        this.paymentOrderId = paymentOrderId;
        this.organizationId = organizationId;
        this.gatewayPaymentId = gatewayPaymentId;
        this.paymentMethod = paymentMethod;
        this.amountMinor = amountMinor;
        this.currency = currency;
        this.status = status;
        this.verifiedSignature = verifiedSignature;
        this.failureReason = failureReason;
        this.createdAt = createdAt;
    }

    UUID getId() { return id; }
    UUID getPaymentOrderId() { return paymentOrderId; }
    String getGatewayPaymentId() { return gatewayPaymentId; }
    String getPaymentMethod() { return paymentMethod; }
    long getAmountMinor() { return amountMinor; }
    String getCurrency() { return currency; }
    String getStatus() { return status; }
    boolean isVerifiedSignature() { return verifiedSignature; }
    Instant getCreatedAt() { return createdAt; }
}

@Entity
@Table(name = "payment_webhook_events")
class PaymentWebhookEventEntity {

    @Id
    private UUID id;

    @Column(name = "gateway_provider", nullable = false, length = 32)
    private String gatewayProvider;

    @Column(name = "event_id", nullable = false, unique = true, length = 160)
    private String eventId;

    @Column(name = "event_type", nullable = false, length = 80)
    private String eventType;

    @Column(name = "payload_sha256", nullable = false, length = 64)
    private String payloadSha256;

    @Column(name = "processed_at", nullable = false)
    private Instant processedAt;

    protected PaymentWebhookEventEntity() {
    }

    PaymentWebhookEventEntity(UUID id, String gatewayProvider, String eventId, String eventType, String payloadSha256, Instant processedAt) {
        this.id = id;
        this.gatewayProvider = gatewayProvider;
        this.eventId = eventId;
        this.eventType = eventType;
        this.payloadSha256 = payloadSha256;
        this.processedAt = processedAt;
    }
}

@Entity
@Table(name = "refunds")
class RefundEntity {

    @Id
    private UUID id;

    @Column(name = "payment_order_id", nullable = false)
    private UUID paymentOrderId;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "gateway_refund_id", unique = true, length = 128)
    private String gatewayRefundId;

    @Column(name = "amount_minor", nullable = false)
    private long amountMinor;

    @Column(nullable = false, length = 255)
    private String reason;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "initiated_by_user_id")
    private UUID initiatedByUserId;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected RefundEntity() {
    }

    RefundEntity(UUID id, UUID paymentOrderId, UUID organizationId, String gatewayRefundId, long amountMinor, String reason, UUID initiatedByUserId, Instant createdAt) {
        this.id = id;
        this.paymentOrderId = paymentOrderId;
        this.organizationId = organizationId;
        this.gatewayRefundId = gatewayRefundId;
        this.amountMinor = amountMinor;
        this.reason = reason;
        this.status = "PROCESSED";
        this.initiatedByUserId = initiatedByUserId;
        this.createdAt = createdAt;
    }

    UUID getId() { return id; }
    UUID getPaymentOrderId() { return paymentOrderId; }
    String getGatewayRefundId() { return gatewayRefundId; }
    long getAmountMinor() { return amountMinor; }
    String getReason() { return reason; }
    String getStatus() { return status; }
    Instant getCreatedAt() { return createdAt; }
}

@Entity
@Table(name = "financial_ledger_entries")
class FinancialLedgerEntryEntity {

    @Id
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "ledger_domain", nullable = false, length = 32)
    private String ledgerDomain;

    @Column(name = "entry_type", nullable = false, length = 32)
    private String entryType;

    @Column(name = "payment_order_id")
    private UUID paymentOrderId;

    @Column(name = "amount_minor", nullable = false)
    private long amountMinor;

    @Column(nullable = false, length = 8)
    private String currency;

    @Column(nullable = false, length = 255)
    private String description;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected FinancialLedgerEntryEntity() {
    }

    FinancialLedgerEntryEntity(UUID id, UUID organizationId, String ledgerDomain, String entryType, UUID paymentOrderId, long amountMinor, String currency, String description, Instant createdAt) {
        this.id = id;
        this.organizationId = organizationId;
        this.ledgerDomain = ledgerDomain;
        this.entryType = entryType;
        this.paymentOrderId = paymentOrderId;
        this.amountMinor = amountMinor;
        this.currency = currency;
        this.description = description;
        this.createdAt = createdAt;
    }

    UUID getId() { return id; }
    String getLedgerDomain() { return ledgerDomain; }
    String getEntryType() { return entryType; }
    UUID getPaymentOrderId() { return paymentOrderId; }
    long getAmountMinor() { return amountMinor; }
    String getCurrency() { return currency; }
    String getDescription() { return description; }
    Instant getCreatedAt() { return createdAt; }
}
