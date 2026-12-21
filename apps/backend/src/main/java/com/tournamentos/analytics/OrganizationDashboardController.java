package com.tournamentos.analytics;

import com.tournamentos.audit.AuditLogDto;
import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}")
@Tag(name = "Organization Analytics", description = "Tenant-scoped dashboard KPIs, activity logs, and workspace search")
public class OrganizationDashboardController {

    private final OrganizationDashboardService dashboardService;

    public OrganizationDashboardController(OrganizationDashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/dashboard")
    @Operation(summary = "Get real tenant-scoped organization dashboard KPIs and activity")
    public OrganizationDashboardService.DashboardSummaryDto getDashboard(
            @PathVariable UUID orgId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return dashboardService.getSummary(orgId, principal.userId());
    }

    @GetMapping("/activity")
    @Operation(summary = "Get recent append-only audit activity for the organization")
    public List<AuditLogDto> getActivity(
            @PathVariable UUID orgId,
            @RequestParam(name = "limit", defaultValue = "20") int limit,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return dashboardService.getActivityFeed(orgId, limit);
    }

    @GetMapping("/search")
    @Operation(summary = "Search scoped workspace entities (members, tournaments, players)")
    public List<OrganizationDashboardService.SearchHitDto> searchWorkspace(
            @PathVariable UUID orgId,
            @RequestParam(name = "q", defaultValue = "") String query,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return dashboardService.searchWorkspace(orgId, query);
    }

    private void requireTenantMembership(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied for organization.");
        }
    }
}
