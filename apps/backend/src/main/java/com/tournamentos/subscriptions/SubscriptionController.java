package com.tournamentos.subscriptions;

import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Subscriptions", description = "Database-driven plans, usage, and billing")
public class SubscriptionController {

    private final SubscriptionService subscriptionService;

    public SubscriptionController(SubscriptionService subscriptionService) {
        this.subscriptionService = subscriptionService;
    }

    public record PlanSelectionRequest(@NotBlank String planCode, String couponCode) {
        public PlanSelectionRequest(String planCode) {
            this(planCode, null);
        }
    }

    public record ValidateCouponRequest(@NotBlank String planCode, @NotBlank String couponCode) {}

    @GetMapping("/subscriptions/plans")
    @Operation(summary = "List active public subscription plans")
    public List<SubscriptionService.PlanDto> listPlans() {
        return subscriptionService.listPublicPlans();
    }

    @GetMapping("/organizations/{orgId}/subscription")
    @Operation(summary = "Get active subscription and usage for an organization")
    public SubscriptionService.SubscriptionSummaryDto getSubscription(
            @PathVariable UUID orgId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return subscriptionService.getOrganizationSubscription(orgId);
    }

    @PostMapping("/organizations/{orgId}/subscription/activate-trial")
    @Operation(summary = "Activate plan trial if permitted by plan configuration")
    public SubscriptionService.SubscriptionSummaryDto activateTrial(
            @PathVariable UUID orgId,
            @Valid @RequestBody PlanSelectionRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireBillingPermission(principal, orgId);
        return subscriptionService.activateTrial(orgId, principal.userId(), request.planCode());
    }

    @PostMapping("/organizations/{orgId}/subscription/validate-coupon")
    @Operation(summary = "Validate a marketing promo/coupon code against a plan before checkout")
    public com.tournamentos.shared.MarketingCouponHelper.CouponEvaluationDto validateCoupon(
            @PathVariable UUID orgId,
            @Valid @RequestBody ValidateCouponRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireBillingPermission(principal, orgId);
        return subscriptionService.previewCouponForPlan(request.planCode(), request.couponCode());
    }

    @PostMapping("/organizations/{orgId}/subscription/change-plan")
    @Operation(summary = "Select or change organization subscription plan")
    public SubscriptionService.SubscriptionSummaryDto changePlan(
            @PathVariable UUID orgId,
            @Valid @RequestBody PlanSelectionRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireBillingPermission(principal, orgId);
        return subscriptionService.changePlan(orgId, principal.userId(), request.planCode(), request.couponCode());
    }

    @PostMapping("/organizations/{orgId}/subscription/cancel")
    @Operation(summary = "Cancel active organization subscription")
    public SubscriptionService.SubscriptionSummaryDto cancel(
            @PathVariable UUID orgId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireBillingPermission(principal, orgId);
        return subscriptionService.cancelSubscription(orgId, principal.userId());
    }

    @GetMapping("/organizations/{orgId}/subscription/invoices")
    @Operation(summary = "List SaaS subscription invoices for organization")
    public List<SubscriptionService.InvoiceDto> listInvoices(
            @PathVariable UUID orgId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireBillingPermission(principal, orgId);
        return subscriptionService.listInvoices(orgId);
    }

    private void requireTenantMembership(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied for organization.");
        }
    }

    private void requireBillingPermission(AuthenticatedPrincipal principal, UUID orgId) {
        requireTenantMembership(principal, orgId);
        if (!principal.hasPermission("org.billing.manage")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing permission: org.billing.manage");
        }
    }
}
