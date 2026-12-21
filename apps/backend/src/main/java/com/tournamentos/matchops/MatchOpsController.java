package com.tournamentos.matchops;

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
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/operations")
@Tag(name = "Match Operations", description = "Command center queue, court occupancy, check-ins, walkovers & incidents")
public class MatchOpsController {

    private final MatchOpsService opsService;

    public MatchOpsController(MatchOpsService opsService) {
        this.opsService = opsService;
    }

    @GetMapping
    @Operation(summary = "Get command center queue, court occupancy, and incidents")
    public MatchOpsService.CommandCenterDto getBoard(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return opsService.getCommandCenter(orgId, tournamentId);
    }

    @PostMapping("/matches/{matchId}/check-in")
    @Operation(summary = "Check in match players")
    public MatchOpsService.CommandCenterDto checkIn(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID matchId,
            @RequestBody MatchOpsService.CheckInRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireOpsManage(principal, orgId);
        return opsService.checkInPlayers(orgId, tournamentId, matchId, principal.userId(), request);
    }

    @PostMapping("/matches/{matchId}/call")
    @Operation(summary = "Call match to court (fails 409 if court occupied or match terminal)")
    public MatchOpsService.CommandCenterDto callToCourt(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID matchId,
            @RequestBody MatchOpsService.CallToCourtRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireOpsManage(principal, orgId);
        return opsService.callToCourt(orgId, tournamentId, matchId, principal.userId(), request);
    }

    @PostMapping("/matches/{matchId}/warmup")
    @Operation(summary = "Start warmup timer on called match")
    public MatchOpsService.CommandCenterDto startWarmup(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID matchId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireOpsManage(principal, orgId);
        return opsService.startWarmup(orgId, tournamentId, matchId, principal.userId());
    }

    @PostMapping("/matches/{matchId}/reassign")
    @Operation(summary = "Delay match or reassign court")
    public MatchOpsService.CommandCenterDto delayOrReassign(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID matchId,
            @RequestBody MatchOpsService.DelayOrReassignRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireOpsManage(principal, orgId);
        return opsService.delayOrReassign(orgId, tournamentId, matchId, principal.userId(), request);
    }

    @PostMapping("/matches/{matchId}/outcome")
    @Operation(summary = "Record exceptional outcome (WALKOVER, RETIREMENT, DISQUALIFICATION, ABANDONMENT)")
    public MatchOpsService.CommandCenterDto recordOutcome(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID matchId,
            @RequestBody MatchOpsService.ExceptionalOutcomeRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireOpsManage(principal, orgId);
        return opsService.recordExceptionalOutcome(orgId, tournamentId, matchId, principal.userId(), request);
    }

    @PostMapping("/matches/{matchId}/incidents")
    @Operation(summary = "Record operational or medical incident")
    public MatchOpsService.CommandCenterDto addIncident(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID matchId,
            @RequestBody MatchOpsService.AddIncidentRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireOpsManage(principal, orgId);
        return opsService.addIncident(orgId, tournamentId, matchId, principal.userId(), request);
    }

    private void requireTenant(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Organization access denied.");
        }
    }

    private void requireOpsManage(AuthenticatedPrincipal principal, UUID orgId) {
        requireTenant(principal, orgId);
        if (!principal.hasPermission("scoring.command")
                && !principal.hasPermission("schedule.manage")
                && !principal.hasPermission("tournament.manage")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing match operations permission.");
        }
    }
}
