package com.tournamentos.courts;

import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}")
@Tag(name = "Courts", description = "Court inventory, status controls, availability windows, and maintenance blocks")
public class CourtController {

    private final CourtService courtService;

    public CourtController(CourtService courtService) {
        this.courtService = courtService;
    }

    @GetMapping("/courts")
    @Operation(summary = "List all courts for organization")
    public List<CourtService.CourtDto> listOrgCourts(
            @PathVariable UUID orgId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return courtService.listCourtsByOrganization(orgId);
    }

    @GetMapping("/venues/{venueId}/courts")
    @Operation(summary = "List courts for venue")
    public List<CourtService.CourtDto> listVenueCourts(
            @PathVariable UUID orgId,
            @PathVariable UUID venueId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return courtService.listCourtsByVenue(orgId, venueId);
    }

    @PostMapping("/venues/{venueId}/courts")
    @Operation(summary = "Create court in venue")
    public CourtService.CourtDto createCourt(
            @PathVariable UUID orgId,
            @PathVariable UUID venueId,
            @RequestBody CourtService.CreateCourtRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return courtService.createCourt(orgId, venueId, principal.userId(), request);
    }

    @PatchMapping("/courts/{courtId}/status")
    @Operation(summary = "Update court operational status")
    public CourtService.CourtDto updateStatus(
            @PathVariable UUID orgId,
            @PathVariable UUID courtId,
            @RequestBody CourtService.UpdateCourtStatusRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return courtService.updateCourtStatus(orgId, courtId, principal.userId(), request != null ? request.status() : null);
    }

    @PostMapping("/courts/{courtId}/availability")
    @Operation(summary = "Add daily court availability window")
    public CourtService.CourtAvailabilityDto addAvailability(
            @PathVariable UUID orgId,
            @PathVariable UUID courtId,
            @RequestBody CourtService.CreateAvailabilityRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return courtService.addAvailability(orgId, courtId, request);
    }

    @GetMapping("/court-blocks")
    @Operation(summary = "List maintenance/break court blocks")
    public List<CourtService.CourtBlockDto> listBlocks(
            @PathVariable UUID orgId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return courtService.listBlocks(orgId);
    }

    @PostMapping("/courts/{courtId}/blocks")
    @Operation(summary = "Create maintenance/break block on court")
    public CourtService.CourtBlockDto addBlock(
            @PathVariable UUID orgId,
            @PathVariable UUID courtId,
            @RequestBody CourtService.CreateBlockRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return courtService.addBlock(orgId, courtId, principal.userId(), request);
    }

    private void requireTenant(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Organization access denied.");
        }
    }

    private void requireManage(AuthenticatedPrincipal principal, UUID orgId) {
        requireTenant(principal, orgId);
        if (!principal.hasPermission("schedule.manage") && !principal.hasPermission("tournament.manage")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing schedule.manage permission.");
        }
    }
}
