package com.tournamentos.analytics;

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

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}")
@Tag(name = "Analytics", description = "Traceable real-DB organization & tournament analytics")
public class AdvancedAnalyticsController {

    private final AdvancedAnalyticsService analyticsService;

    public AdvancedAnalyticsController(AdvancedAnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/analytics")
    @Operation(summary = "Get organization analytics metrics optionally scoped to a tournament")
    public AdvancedAnalyticsService.AnalyticsDashboardDto getOrgAnalytics(
            @PathVariable UUID orgId,
            @RequestParam(required = false) UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return analyticsService.getAnalytics(orgId, tournamentId);
    }

    @GetMapping("/tournaments/{tournamentId}/analytics")
    @Operation(summary = "Get tournament-level analytics breakdown")
    public AdvancedAnalyticsService.AnalyticsDashboardDto getTournamentAnalytics(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return analyticsService.getAnalytics(orgId, tournamentId);
    }

    private void requireTenant(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Organization access denied.");
        }
    }
}
