package com.tournamentos.platformadmin;

import com.tournamentos.shared.AuthenticatedPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('PLATFORM_SUPER_ADMIN')")
class PlatformAdminController {

    private final PlatformAdminService adminService;

    PlatformAdminController(PlatformAdminService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/overview")
    PlatformAdminService.PlatformOverviewDto overview(@AuthenticationPrincipal AuthenticatedPrincipal principal) {
        requirePlatformAdmin(principal);
        return adminService.getOverview();
    }

    @GetMapping("/organizations")
    List<PlatformAdminService.AdminOrganizationSummaryDto> organizations(
            @RequestParam(name = "q", required = false) String query,
            @RequestParam(name = "status", required = false) String status,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePlatformAdmin(principal);
        return adminService.listOrganizations(query, status);
    }

    @GetMapping("/organizations/{orgId}")
    PlatformAdminService.AdminOrganizationDetailDto inspectOrganization(
            @PathVariable UUID orgId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePlatformAdmin(principal);
        return adminService.inspectOrganization(orgId, principal);
    }

    @PostMapping("/organizations/{orgId}/suspend")
    PlatformAdminService.AdminOrganizationSummaryDto suspendOrganization(
            @PathVariable UUID orgId,
            @RequestBody PlatformAdminService.SuspendOrganizationRequest body,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePlatformAdmin(principal);
        return adminService.suspendOrganization(orgId, body != null ? body.reason() : null, principal);
    }

    @PostMapping("/organizations/{orgId}/reactivate")
    PlatformAdminService.AdminOrganizationSummaryDto reactivateOrganization(
            @PathVariable UUID orgId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePlatformAdmin(principal);
        return adminService.reactivateOrganization(orgId, principal);
    }

    @GetMapping("/plans")
    List<PlatformAdminService.AdminPlanDto> listPlans(@AuthenticationPrincipal AuthenticatedPrincipal principal) {
        requirePlatformAdmin(principal);
        return adminService.listPlans();
    }

    @PutMapping("/plans/{planId}")
    PlatformAdminService.AdminPlanDto updatePlan(
            @PathVariable UUID planId,
            @RequestBody PlatformAdminService.UpdatePlanRequest body,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePlatformAdmin(principal);
        return adminService.updatePlan(planId, body, principal);
    }

    @GetMapping("/transactions")
    List<PlatformAdminService.AdminTransactionDto> transactions(@AuthenticationPrincipal AuthenticatedPrincipal principal) {
        requirePlatformAdmin(principal);
        return adminService.listTransactions();
    }

    @GetMapping("/audit")
    List<PlatformAdminService.AdminAuditEntryDto> audit(
            @RequestParam(name = "action", required = false) String action,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePlatformAdmin(principal);
        return adminService.listAuditLogs(action);
    }

    @GetMapping("/health")
    PlatformAdminService.PlatformHealthDto health(@AuthenticationPrincipal AuthenticatedPrincipal principal) {
        requirePlatformAdmin(principal);
        return adminService.getHealthDiagnostics();
    }

    @PostMapping("/health/jobs/{jobType}/{jobId}/retry")
    Map<String, String> retryJob(
            @PathVariable String jobType,
            @PathVariable UUID jobId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePlatformAdmin(principal);
        adminService.retryJob(jobType, jobId, principal);
        return Map.of("status", "RETRIED");
    }

    @GetMapping("/coupons")
    List<PlatformAdminService.MarketingCouponDto> listCoupons(@AuthenticationPrincipal AuthenticatedPrincipal principal) {
        requirePlatformAdmin(principal);
        return adminService.listCoupons();
    }

    @PostMapping("/coupons")
    @org.springframework.web.bind.annotation.ResponseStatus(HttpStatus.CREATED)
    PlatformAdminService.MarketingCouponDto createCoupon(
            @RequestBody PlatformAdminService.CreateCouponRequest body,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePlatformAdmin(principal);
        return adminService.createCoupon(body, principal);
    }

    @PostMapping("/coupons/{couponId}/toggle")
    PlatformAdminService.MarketingCouponDto toggleCoupon(
            @PathVariable UUID couponId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePlatformAdmin(principal);
        return adminService.toggleCoupon(couponId, principal);
    }

    private void requirePlatformAdmin(AuthenticatedPrincipal principal) {
        if (principal == null || !principal.platformAdmin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Platform Super Admin role required.");
        }
    }
}
