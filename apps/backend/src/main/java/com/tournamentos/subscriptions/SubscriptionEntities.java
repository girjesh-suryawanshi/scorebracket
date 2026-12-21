package com.tournamentos.subscriptions;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "subscription_plans")
class SubscriptionPlanEntity {
    @Id
    private UUID id;
    @Column(nullable = false, unique = true, length = 64)
    private String code;
    @Column(nullable = false, length = 120)
    private String name;
    private String description;
    @Column(name = "billing_cycle", nullable = false, length = 32)
    private String billingCycle;
    @Column(name = "price_minor", nullable = false)
    private long priceMinor;
    @Column(nullable = false, length = 3)
    private String currency;
    @Column(name = "trial_days", nullable = false)
    private int trialDays;
    @Column(name = "grace_days", nullable = false)
    private int graceDays;
    @Column(name = "is_active", nullable = false)
    private boolean active;
    @Column(name = "is_public", nullable = false)
    private boolean publicPlan;
    @Column(name = "sort_order", nullable = false)
    private int sortOrder;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected SubscriptionPlanEntity() {}

    SubscriptionPlanEntity(UUID id, String code, String name, String description, String billingCycle,
                           long priceMinor, String currency, int trialDays, int graceDays,
                           boolean active, boolean publicPlan, int sortOrder, Instant createdAt) {
        this.id = id;
        this.code = code;
        this.name = name;
        this.description = description;
        this.billingCycle = billingCycle;
        this.priceMinor = priceMinor;
        this.currency = currency;
        this.trialDays = trialDays;
        this.graceDays = graceDays;
        this.active = active;
        this.publicPlan = publicPlan;
        this.sortOrder = sortOrder;
        this.createdAt = createdAt;
    }

    UUID getId() { return id; }
    String getCode() { return code; }
    String getName() { return name; }
    String getDescription() { return description; }
    String getBillingCycle() { return billingCycle; }
    long getPriceMinor() { return priceMinor; }
    String getCurrency() { return currency; }
    int getTrialDays() { return trialDays; }
    int getGraceDays() { return graceDays; }
    boolean isActive() { return active; }
    boolean isPublicPlan() { return publicPlan; }
}

@Entity
@Table(name = "plan_entitlements")
class PlanEntitlementEntity {
    @Id
    private UUID id;
    @Column(name = "plan_id", nullable = false)
    private UUID planId;
    @Column(name = "entitlement_key", nullable = false, length = 80)
    private String entitlementKey;
    @Column(name = "limit_value")
    private Long limitValue;
    @Column(name = "is_enabled", nullable = false)
    private boolean enabled;

    protected PlanEntitlementEntity() {}

    PlanEntitlementEntity(UUID id, UUID planId, String entitlementKey, Long limitValue, boolean enabled) {
        this.id = id;
        this.planId = planId;
        this.entitlementKey = entitlementKey;
        this.limitValue = limitValue;
        this.enabled = enabled;
    }

    UUID getPlanId() { return planId; }
    String getEntitlementKey() { return entitlementKey; }
    Long getLimitValue() { return limitValue; }
    boolean isEnabled() { return enabled; }
}

@Entity
@Table(name = "subscriptions")
class SubscriptionEntity {
    @Id
    private UUID id;
    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;
    @Column(name = "plan_id", nullable = false)
    private UUID planId;
    @Column(nullable = false, length = 32)
    private String status;
    @Column(name = "current_period_start", nullable = false)
    private Instant currentPeriodStart;
    @Column(name = "current_period_end", nullable = false)
    private Instant currentPeriodEnd;
    @Column(name = "grace_ends_at")
    private Instant graceEndsAt;
    @Column(name = "cancelled_at")
    private Instant cancelledAt;
    @Version
    private long version;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected SubscriptionEntity() {}

    SubscriptionEntity(UUID id, UUID organizationId, UUID planId, String status,
                       Instant currentPeriodStart, Instant currentPeriodEnd, Instant graceEndsAt, Instant createdAt) {
        this.id = id;
        this.organizationId = organizationId;
        this.planId = planId;
        this.status = status;
        this.currentPeriodStart = currentPeriodStart;
        this.currentPeriodEnd = currentPeriodEnd;
        this.graceEndsAt = graceEndsAt;
        this.createdAt = createdAt;
        this.updatedAt = createdAt;
    }

    UUID getId() { return id; }
    UUID getOrganizationId() { return organizationId; }
    UUID getPlanId() { return planId; }
    String getStatus() { return status; }
    Instant getCurrentPeriodStart() { return currentPeriodStart; }
    Instant getCurrentPeriodEnd() { return currentPeriodEnd; }
    Instant getGraceEndsAt() { return graceEndsAt; }
    Instant getCancelledAt() { return cancelledAt; }

    void changePlan(UUID newPlanId, String status, Instant start, Instant end, Instant graceEnd, Instant now) {
        this.planId = newPlanId;
        this.status = status;
        this.currentPeriodStart = start;
        this.currentPeriodEnd = end;
        this.graceEndsAt = graceEnd;
        this.cancelledAt = null;
        this.updatedAt = now;
    }

    void markCancelled(Instant now) {
        this.status = "CANCELLED";
        this.cancelledAt = now;
        this.updatedAt = now;
    }

    void transitionStatus(String newStatus, Instant now) {
        this.status = newStatus;
        this.updatedAt = now;
    }
}

@Entity
@Table(name = "subscription_usage")
class SubscriptionUsageEntity {
    @Id
    private UUID id;
    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;
    @Column(name = "subscription_id", nullable = false)
    private UUID subscriptionId;
    @Column(name = "metric_key", nullable = false, length = 80)
    private String metricKey;
    @Column(name = "current_value", nullable = false)
    private long currentValue;
    @Column(name = "period_start", nullable = false)
    private Instant periodStart;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected SubscriptionUsageEntity() {}

    SubscriptionUsageEntity(UUID id, UUID organizationId, UUID subscriptionId, String metricKey,
                            long currentValue, Instant periodStart, Instant updatedAt) {
        this.id = id;
        this.organizationId = organizationId;
        this.subscriptionId = subscriptionId;
        this.metricKey = metricKey;
        this.currentValue = currentValue;
        this.periodStart = periodStart;
        this.updatedAt = updatedAt;
    }

    String getMetricKey() { return metricKey; }
    long getCurrentValue() { return currentValue; }
    void increment(long delta, Instant now) {
        this.currentValue = Math.max(0, this.currentValue + delta);
        this.updatedAt = now;
    }
}

@Entity
@Table(name = "subscription_invoices")
class SubscriptionInvoiceEntity {
    @Id
    private UUID id;
    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;
    @Column(name = "subscription_id", nullable = false)
    private UUID subscriptionId;
    @Column(name = "invoice_number", nullable = false, unique = true, length = 64)
    private String invoiceNumber;
    @Column(name = "amount_minor", nullable = false)
    private long amountMinor;
    @Column(nullable = false, length = 3)
    private String currency;
    @Column(nullable = false, length = 32)
    private String status;
    @Column(name = "issued_at", nullable = false)
    private Instant issuedAt;
    @Column(name = "paid_at")
    private Instant paidAt;

    protected SubscriptionInvoiceEntity() {}

    SubscriptionInvoiceEntity(UUID id, UUID organizationId, UUID subscriptionId, String invoiceNumber,
                              long amountMinor, String currency, String status, Instant issuedAt, Instant paidAt) {
        this.id = id;
        this.organizationId = organizationId;
        this.subscriptionId = subscriptionId;
        this.invoiceNumber = invoiceNumber;
        this.amountMinor = amountMinor;
        this.currency = currency;
        this.status = status;
        this.issuedAt = issuedAt;
        this.paidAt = paidAt;
    }

    UUID getId() { return id; }
    String getInvoiceNumber() { return invoiceNumber; }
    long getAmountMinor() { return amountMinor; }
    String getCurrency() { return currency; }
    String getStatus() { return status; }
    Instant getIssuedAt() { return issuedAt; }
    Instant getPaidAt() { return paidAt; }
}
