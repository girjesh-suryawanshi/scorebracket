package com.tournamentos.results;

import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/results")
@Tag(name = "Results & Standings", description = "Authoritative badminton standings, podiums, finalization locks & CSV exports")
public class ResultsController {

    private final ResultsService resultsService;

    public ResultsController(ResultsService resultsService) {
        this.resultsService = resultsService;
    }

    @GetMapping
    @Operation(summary = "Get category match results, standings, podiums, and lock state")
    public ResultsService.TournamentResultsDto getResults(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return resultsService.getTournamentResults(orgId, tournamentId);
    }

    @PostMapping("/categories/{categoryId}/recompute")
    @Operation(summary = "Recompute official standings (fails 409 if category is finalized)")
    public ResultsService.TournamentResultsDto recompute(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return resultsService.recomputeStandings(orgId, tournamentId, categoryId, principal.userId());
    }

    @PostMapping("/categories/{categoryId}/finalize")
    @Operation(summary = "Compute final rankings and lock category against silent edits")
    public ResultsService.TournamentResultsDto finalizeCategory(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return resultsService.finalizeCategory(orgId, tournamentId, categoryId, principal.userId());
    }

    @PostMapping("/categories/{categoryId}/unfinalize")
    @Operation(summary = "Audit-unfinalize category results with explicit reason")
    public ResultsService.TournamentResultsDto unfinalizeCategory(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return resultsService.unfinalizeCategory(orgId, tournamentId, categoryId, body != null ? body.get("reason") : null, principal.userId());
    }

    @PostMapping("/categories/{categoryId}/apply-elo")
    @Operation(summary = "Sync organization ELO ratings idempotently from completed matches in category")
    public Map<String, Object> applyElo(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return resultsService.applyEloForCategory(orgId, tournamentId, categoryId, principal.userId());
    }

    @GetMapping("/export.csv")
    @Operation(summary = "Export formula-safe standings CSV")
    public ResponseEntity<String> exportCsv(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"tournament-results.csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(resultsService.exportCsv(orgId, tournamentId));
    }

    private void requireTenant(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Organization access denied.");
        }
    }

    private void requireManage(AuthenticatedPrincipal principal, UUID orgId) {
        requireTenant(principal, orgId);
        if (!principal.hasPermission("tournament.manage") && !principal.hasPermission("draw.manage")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing tournament.manage permission.");
        }
    }
}
