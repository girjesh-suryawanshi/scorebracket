package com.tournamentos.seeding;

import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/categories/{categoryId}/seedings")
@Tag(name = "Seeding", description = "Category participant seeding management")
public class SeedingController {

    private final SeedingService seedingService;

    public SeedingController(SeedingService seedingService) {
        this.seedingService = seedingService;
    }

    @GetMapping
    @Operation(summary = "List approved category entrants with seed numbers")
    public List<SeedingService.SeedingEntryDto> listSeedings(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return seedingService.listCategoryEntrantsWithSeeds(orgId, tournamentId, categoryId);
    }

    @PostMapping
    @Operation(summary = "Save manual seed assignments for a category")
    public List<SeedingService.SeedingEntryDto> saveSeedings(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @RequestBody List<SeedingService.SeedAssignment> assignments,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "draw.manage");
        return seedingService.saveSeedings(orgId, tournamentId, categoryId, principal.userId(), assignments);
    }

    @PostMapping("/auto")
    @Operation(summary = "Auto-assign top seeds based on player ranking points")
    public List<SeedingService.SeedingEntryDto> autoSeed(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @RequestParam(name = "maxSeeds", defaultValue = "8") int maxSeeds,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "draw.manage");
        return seedingService.autoSeedByRanking(orgId, tournamentId, categoryId, principal.userId(), maxSeeds);
    }

    private void requireTenantMembership(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied for organization.");
        }
    }

    private void requirePermission(AuthenticatedPrincipal principal, UUID orgId, String permission) {
        requireTenantMembership(principal, orgId);
        if (!principal.hasPermission(permission)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing permission: " + permission);
        }
    }
}
