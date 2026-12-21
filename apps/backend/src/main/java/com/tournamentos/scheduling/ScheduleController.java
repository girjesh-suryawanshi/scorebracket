package com.tournamentos.scheduling;

import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/schedules")
@Tag(name = "Scheduling", description = "Constraint-based court & match scheduling, conflict checks, and publication")
public class ScheduleController {

    private final SchedulingService schedulingService;

    public ScheduleController(SchedulingService schedulingService) {
        this.schedulingService = schedulingService;
    }

    @GetMapping
    @Operation(summary = "Get tournament scheduling board with courts, blocks, scheduled matches, and conflicts")
    public SchedulingService.ScheduleBoardDto getBoard(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return schedulingService.getScheduleBoard(orgId, tournamentId);
    }

    @PutMapping("/matches/{matchId}")
    @Operation(summary = "Assign or reschedule a single match to a court & window with overlap/rest/dependency validation")
    public SchedulingService.ScheduledMatchDto scheduleMatch(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID matchId,
            @RequestBody SchedulingService.ScheduleMatchRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return schedulingService.scheduleMatch(orgId, tournamentId, matchId, principal.userId(), request);
    }

    @DeleteMapping("/matches/{matchId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Remove court/time assignment for a match")
    public void unscheduleMatch(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID matchId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        schedulingService.unscheduleMatch(orgId, tournamentId, matchId, principal.userId());
    }

    @PostMapping("/auto")
    @Operation(summary = "Deterministic constraint-based auto-scheduler across available courts")
    public SchedulingService.ScheduleBoardDto autoSchedule(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestBody(required = false) SchedulingService.AutoScheduleRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return schedulingService.autoSchedule(orgId, tournamentId, principal.userId(), request);
    }

    @GetMapping("/conflicts")
    @Operation(summary = "Inspect active court, player, rest-gap, and dependency conflicts")
    public List<SchedulingService.ScheduleConflictDto> listConflicts(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return schedulingService.getScheduleBoard(orgId, tournamentId).conflicts();
    }

    @PostMapping("/publish")
    @Operation(summary = "Publish conflict-free tournament schedule version")
    public SchedulingService.ScheduleBoardDto publish(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return schedulingService.publishSchedule(orgId, tournamentId, principal.userId());
    }

    @PutMapping("/matches/{matchId}/umpire")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Assign umpire to a scheduled match")
    public void assignUmpire(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID matchId,
            @RequestBody SchedulingService.AssignUmpireRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        schedulingService.assignUmpire(orgId, tournamentId, matchId, principal.userId(), request);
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
