package com.tournamentos.venues;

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
@RequestMapping("/api/v1/organizations/{orgId}/venues")
@Tag(name = "Venues", description = "Organization venue setup and primary arena configuration")
public class VenueController {

    private final VenueService venueService;

    public VenueController(VenueService venueService) {
        this.venueService = venueService;
    }

    @GetMapping
    @Operation(summary = "List venues for organization")
    public List<VenueService.VenueDto> listVenues(
            @PathVariable UUID orgId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return venueService.listVenues(orgId);
    }

    @GetMapping("/{venueId}")
    @Operation(summary = "Get single venue details")
    public VenueService.VenueDto getVenue(
            @PathVariable UUID orgId,
            @PathVariable UUID venueId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return venueService.getVenue(orgId, venueId);
    }

    @PostMapping
    @Operation(summary = "Create venue")
    public VenueService.VenueDto createVenue(
            @PathVariable UUID orgId,
            @RequestBody VenueService.CreateVenueRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireScheduleManage(principal, orgId);
        return venueService.createVenue(orgId, principal.userId(), request);
    }

    @PatchMapping("/{venueId}")
    @Operation(summary = "Update venue")
    public VenueService.VenueDto updateVenue(
            @PathVariable UUID orgId,
            @PathVariable UUID venueId,
            @RequestBody VenueService.CreateVenueRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireScheduleManage(principal, orgId);
        return venueService.updateVenue(orgId, venueId, principal.userId(), request);
    }

    private void requireTenant(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Organization access denied.");
        }
    }

    private void requireScheduleManage(AuthenticatedPrincipal principal, UUID orgId) {
        requireTenant(principal, orgId);
        if (!principal.hasPermission("schedule.manage") && !principal.hasPermission("tournament.manage")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing schedule.manage permission.");
        }
    }
}
