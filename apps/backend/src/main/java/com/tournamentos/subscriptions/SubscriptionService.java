package com.tournamentos.subscriptions;

import com.tournamentos.audit.AuditService;
import com.tournamentos.shared.MarketingCouponHelper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class SubscriptionService {

    private final SubscriptionPlanRepository planRepo;
    private final PlanEntitlementRepository entitlementRepo;
    private final SubscriptionRepository subscriptionRepo;
    private final SubscriptionUsageRepository usageRepo;
    private final SubscriptionInvoiceRepository invoiceRepo;
    private final AuditService auditService;
    private final MarketingCouponHelper couponHelper;

    SubscriptionService(
            SubscriptionPlanRepository planRepo,
            PlanEntitlementRepository entitlementRepo,
            SubscriptionRepository subscriptionRepo,
            SubscriptionUsageRepository usageRepo,
            SubscriptionInvoiceRepository invoiceRepo,
            AuditService auditService,
            MarketingCouponHelper couponHelper
    ) {
        this.planRepo = planRepo;
        this.entitlementRepo = entitlementRepo;
        this.subscriptionRepo = subscriptionRepo;
        this.usageRepo = usageRepo;
        this.invoiceRepo = invoiceRepo;
        this.auditService = auditService;
        this.couponHelper = couponHelper;
    }

    public record EntitlementDto(String key, Long limitValue, boolean enabled) {}

    public record PlanDto(
            UUID id, String code, String name, String description, String billingCycle,
            long priceMinor, String currency, int trialDays, int graceDays, List<EntitlementDto> entitlements
    ) {}

    public record UsageDto(String metricKey, long currentValue, Long limitValue) {}

    public record SubscriptionSummaryDto(
            UUID id, UUID organizationId, String status, PlanDto plan,
            Instant currentPeriodStart, Instant currentPeriodEnd, Instant graceEndsAt,
            List<UsageDto> usage
    ) {}

    public record InvoiceDto(
            UUID id, String invoiceNumber, long amountMinor, String currency,
            String status, Instant issuedAt, Instant paidAt
    ) {}

    @Transactional(readOnly = true)
    public List<PlanDto> listPublicPlans() {
        return planRepo.findByActiveTrueAndPublicPlanTrueOrderBySortOrderAsc().stream()
                .map(this::toPlanDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public SubscriptionSummaryDto getOrganizationSubscription(UUID orgId) {
        SubscriptionEntity sub = subscriptionRepo.findTopByOrganizationIdOrderByCreatedAtDesc(orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No subscription found for organization."));
        return toSummaryDto(sub);
    }

    @Transactional(readOnly = true)
    public java.util.Optional<SubscriptionSummaryDto> findOrganizationSubscription(UUID orgId) {
        return subscriptionRepo.findTopByOrganizationIdOrderByCreatedAtDesc(orgId)
                .map(this::toSummaryDto);
    }

    @Transactional
    public SubscriptionSummaryDto activateTrial(UUID orgId, UUID actorUserId, String planCode) {
        SubscriptionPlanEntity plan = planRepo.findByCodeAndActiveTrue(planCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Subscription plan not found."));
        if (plan.getTrialDays() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected plan does not offer a trial.");
        }
        if (subscriptionRepo.existsByOrganizationIdAndStatus(orgId, "TRIAL")
                || subscriptionRepo.findTopByOrganizationIdOrderByCreatedAtDesc(orgId).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Organization already has or used a subscription.");
        }

        Instant now = Instant.now();
        Instant end = now.plus(plan.getTrialDays(), ChronoUnit.DAYS);
        SubscriptionEntity sub = subscriptionRepo.save(new SubscriptionEntity(
                UUID.randomUUID(), orgId, plan.getId(), "TRIAL",
                now, end, end.plus(plan.getGraceDays(), ChronoUnit.DAYS), now
        ));
        auditService.record(orgId, actorUserId, "SUBSCRIPTION_TRIAL_ACTIVATED", "SUBSCRIPTION", sub.getId().toString(), null);
        return toSummaryDto(sub);
    }

    @Transactional(readOnly = true)
    public MarketingCouponHelper.CouponEvaluationDto previewCouponForPlan(String planCode, String couponCode) {
        SubscriptionPlanEntity plan = planRepo.findByCodeAndActiveTrue(planCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Subscription plan not found."));
        return couponHelper.previewCoupon(couponCode, "SUBSCRIPTION", plan.getPriceMinor());
    }

    @Transactional
    public SubscriptionSummaryDto changePlan(UUID orgId, UUID actorUserId, String planCode) {
        return changePlan(orgId, actorUserId, planCode, null);
    }

    @Transactional
    public SubscriptionSummaryDto changePlan(UUID orgId, UUID actorUserId, String planCode, String couponCode) {
        SubscriptionPlanEntity plan = planRepo.findByCodeAndActiveTrue(planCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Subscription plan not found."));

        Instant now = Instant.now();
        Duration cycle = "ANNUAL".equalsIgnoreCase(plan.getBillingCycle())
                ? Duration.ofDays(365) : Duration.ofDays(30);
        Instant end = now.plus(cycle);
        Instant graceEnd = end.plus(plan.getGraceDays(), ChronoUnit.DAYS);

        SubscriptionEntity sub = subscriptionRepo.findLatestForUpdate(orgId)
                .map(existing -> {
                    existing.changePlan(plan.getId(), "ACTIVE", now, end, graceEnd, now);
                    return subscriptionRepo.save(existing);
                })
                .orElseGet(() -> subscriptionRepo.save(new SubscriptionEntity(
                        UUID.randomUUID(), orgId, plan.getId(), "ACTIVE", now, end, graceEnd, now
                )));

        long finalPriceMinor = plan.getPriceMinor();
        String redeemedCode = null;
        if (couponCode != null && !couponCode.isBlank()) {
            var eval = couponHelper.redeemCoupon(couponCode, "SUBSCRIPTION", orgId, actorUserId, sub.getId(), plan.getPriceMinor());
            finalPriceMinor = eval.finalAmountMinor();
            redeemedCode = eval.code();
            auditService.record(orgId, actorUserId, "COUPON_REDEEMED", "SUBSCRIPTION", sub.getId().toString(),
                    "{\"couponCode\":\"" + redeemedCode + "\",\"discountMinor\":" + eval.discountMinor() + ",\"finalPriceMinor\":" + finalPriceMinor + "}");
        }

        if (finalPriceMinor > 0) {
            String invNum = "INV-" + orgId.toString().substring(0, 8).toUpperCase() + "-" + System.currentTimeMillis();
            invoiceRepo.save(new SubscriptionInvoiceEntity(
                    UUID.randomUUID(), orgId, sub.getId(), invNum,
                    finalPriceMinor, plan.getCurrency(), "ISSUED", now, null
            ));
        } else if (redeemedCode != null) {
            String invNum = "PROMO-" + orgId.toString().substring(0, 6).toUpperCase() + "-" + System.currentTimeMillis();
            invoiceRepo.save(new SubscriptionInvoiceEntity(
                    UUID.randomUUID(), orgId, sub.getId(), invNum,
                    0L, plan.getCurrency(), "PAID", now, now
            ));
        }

        auditService.record(orgId, actorUserId, "SUBSCRIPTION_PLAN_CHANGED", "SUBSCRIPTION", sub.getId().toString(),
                "{\"planCode\":\"" + plan.getCode() + "\"" + (redeemedCode != null ? ",\"couponCode\":\"" + redeemedCode + "\"" : "") + "}");
        return toSummaryDto(sub);
    }

    @Transactional
    public SubscriptionSummaryDto cancelSubscription(UUID orgId, UUID actorUserId) {
        SubscriptionEntity sub = subscriptionRepo.findLatestForUpdate(orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No active subscription found."));
        Instant now = Instant.now();
        sub.markCancelled(now);
        subscriptionRepo.save(sub);
        auditService.record(orgId, actorUserId, "SUBSCRIPTION_CANCELLED", "SUBSCRIPTION", sub.getId().toString(), null);
        return toSummaryDto(sub);
    }

    @Transactional(readOnly = true)
    public List<InvoiceDto> listInvoices(UUID orgId) {
        return invoiceRepo.findByOrganizationIdOrderByIssuedAtDesc(orgId).stream()
                .map(inv -> new InvoiceDto(inv.getId(), inv.getInvoiceNumber(), inv.getAmountMinor(),
                        inv.getCurrency(), inv.getStatus(), inv.getIssuedAt(), inv.getPaidAt()))
                .toList();
    }

    @Transactional
    public void verifyAndConsumeQuotaIfSubscribed(UUID orgId, String metricKey, long delta) {
        if (subscriptionRepo.findTopByOrganizationIdOrderByCreatedAtDesc(orgId).isEmpty()) {
            return;
        }
        verifyAndConsumeQuota(orgId, metricKey, delta);
    }

    /**
     * Transactionally verifies active subscription and enforces quota before incrementing usage.
     */
    @Transactional
    public void verifyAndConsumeQuota(UUID orgId, String metricKey, long delta) {
        SubscriptionEntity sub = subscriptionRepo.findLatestForUpdate(orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Active subscription required."));

        Instant now = Instant.now();
        if ("EXPIRED".equals(sub.getStatus()) || "CANCELLED".equals(sub.getStatus())
                || (sub.getGraceEndsAt() != null && sub.getGraceEndsAt().isBefore(now))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Subscription is expired or cancelled.");
        }

        PlanEntitlementEntity ent = entitlementRepo.findByPlanIdAndEntitlementKey(sub.getPlanId(), metricKey)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Entitlement not included in plan: " + metricKey));

        if (!ent.isEnabled()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Feature not enabled on current plan: " + metricKey);
        }

        SubscriptionUsageEntity usage = usageRepo
                .findBySubscriptionIdAndMetricKeyAndPeriodStart(sub.getId(), metricKey, sub.getCurrentPeriodStart())
                .orElseGet(() -> usageRepo.save(new SubscriptionUsageEntity(
                        UUID.randomUUID(), orgId, sub.getId(), metricKey, 0L, sub.getCurrentPeriodStart(), now
                )));

        if (ent.getLimitValue() != null && usage.getCurrentValue() + delta > ent.getLimitValue()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Plan quota exceeded for " + metricKey + " (limit: " + ent.getLimitValue() + ").");
        }

        usage.increment(delta, now);
        usageRepo.save(usage);
    }

    @Transactional(readOnly = true)
    public boolean isFeatureEnabled(UUID orgId, String entitlementKey) {
        return subscriptionRepo.findTopByOrganizationIdOrderByCreatedAtDesc(orgId)
                .filter(s -> "ACTIVE".equals(s.getStatus()) || "TRIAL".equals(s.getStatus()) || "GRACE".equals(s.getStatus()))
                .flatMap(s -> entitlementRepo.findByPlanIdAndEntitlementKey(s.getPlanId(), entitlementKey))
                .map(PlanEntitlementEntity::isEnabled)
                .orElse(false);
    }

    @Transactional
    public int processExpirations(Instant asOf) {
        int count = 0;
        for (SubscriptionEntity s : subscriptionRepo.findByStatusInAndCurrentPeriodEndBefore(List.of("ACTIVE", "TRIAL"), asOf)) {
            if (s.getGraceEndsAt() != null && s.getGraceEndsAt().isAfter(asOf)) {
                s.transitionStatus("GRACE", asOf);
            } else {
                s.transitionStatus("EXPIRED", asOf);
            }
            subscriptionRepo.save(s);
            count++;
        }
        for (SubscriptionEntity s : subscriptionRepo.findByStatusAndGraceEndsAtBefore("GRACE", asOf)) {
            s.transitionStatus("EXPIRED", asOf);
            subscriptionRepo.save(s);
            count++;
        }
        return count;
    }

    private PlanDto toPlanDto(SubscriptionPlanEntity plan) {
        List<EntitlementDto> ents = entitlementRepo.findByPlanId(plan.getId()).stream()
                .map(e -> new EntitlementDto(e.getEntitlementKey(), e.getLimitValue(), e.isEnabled()))
                .toList();
        return new PlanDto(plan.getId(), plan.getCode(), plan.getName(), plan.getDescription(),
                plan.getBillingCycle(), plan.getPriceMinor(), plan.getCurrency(),
                plan.getTrialDays(), plan.getGraceDays(), ents);
    }

    private SubscriptionSummaryDto toSummaryDto(SubscriptionEntity sub) {
        SubscriptionPlanEntity plan = planRepo.findById(sub.getPlanId()).orElseThrow();
        PlanDto planDto = toPlanDto(plan);
        Map<String, Long> usageMap = usageRepo.findBySubscriptionId(sub.getId()).stream()
                .collect(Collectors.toMap(SubscriptionUsageEntity::getMetricKey, SubscriptionUsageEntity::getCurrentValue, (a, b) -> b));
        List<UsageDto> usageList = planDto.entitlements().stream()
                .filter(e -> e.limitValue() != null)
                .map(e -> new UsageDto(e.key(), usageMap.getOrDefault(e.key(), 0L), e.limitValue()))
                .toList();
        return new SubscriptionSummaryDto(sub.getId(), sub.getOrganizationId(), sub.getStatus(),
                planDto, sub.getCurrentPeriodStart(), sub.getCurrentPeriodEnd(), sub.getGraceEndsAt(), usageList);
    }
}
