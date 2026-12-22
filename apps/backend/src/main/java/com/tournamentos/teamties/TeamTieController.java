package com.tournamentos.teamties;

import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}")
@Tag(name = "Team Ties", description = "Inter-club & corporate multi-match team tie fixtures and rubber scoring")
public class TeamTieController {

    private final TeamTieService teamTieService;

    public TeamTieController(TeamTieService teamTieService) {
        this.teamTieService = teamTieService;
    }

    @GetMapping("/categories/{categoryId}/team-ties/config")
    @Operation(summary = "Get category team-tie rubber configuration")
    public TeamTieService.TieConfigDto getConfig(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return teamTieService.getCategoryConfig(orgId, tournamentId, categoryId);
    }

    @PutMapping("/categories/{categoryId}/team-ties/config")
    @Operation(summary = "Configure category team-tie format (e.g. 3 Singles + 2 Doubles)")
    public TeamTieService.TieConfigDto configure(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @RequestBody TeamTieService.ConfigureTieRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return teamTieService.configureCategoryTie(orgId, tournamentId, categoryId, principal.userId(), request);
    }

    @PostMapping("/categories/{categoryId}/team-ties/generate")
    @Operation(summary = "Generate team tie fixtures from approved team registrations")
    public List<TeamTieService.TeamTieDto> generateTies(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return teamTieService.generateTies(orgId, tournamentId, categoryId, principal.userId());
    }

    @GetMapping("/categories/{categoryId}/team-ties")
    @Operation(summary = "List team ties and their individual rubbers")
    public List<TeamTieService.TeamTieDto> listTies(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return teamTieService.listTies(orgId, tournamentId, categoryId);
    }

    @PutMapping("/team-ties/{tieId}/lineup")
    @Operation(summary = "Submit or update player line-ups per rubber in a team tie")
    public TeamTieService.TeamTieDto updateLineup(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID tieId,
            @RequestBody List<TeamTieService.UpdateLineupItem> items,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return teamTieService.updateLineup(orgId, tournamentId, tieId, principal.userId(), items);
    }

    @PostMapping("/team-ties/{tieId}/rubbers/{rubberId}/score")
    @Operation(summary = "Record winner and score for an individual rubber and update aggregate tie score")
    public TeamTieService.TeamTieDto scoreRubber(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID tieId,
            @PathVariable UUID rubberId,
            @RequestBody TeamTieService.ScoreRubberRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return teamTieService.scoreRubber(orgId, tournamentId, tieId, rubberId, principal.userId(), request);
    }

    private void requireTenant(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Organization access denied.");
        }
    }

    private void requireManage(AuthenticatedPrincipal principal, UUID orgId) {
        requireTenant(principal, orgId);
        if (!principal.hasPermission("draw.manage") && !principal.hasPermission("tournament.manage")
                && !principal.hasPermission("scoring.command")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing draw.manage or scoring.command permission.");
        }
    }
}
