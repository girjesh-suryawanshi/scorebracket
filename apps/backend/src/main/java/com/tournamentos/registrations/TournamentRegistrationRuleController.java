package com.tournamentos.registrations;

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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/registration-rules")
@Tag(name = "Registration & Category Rules", description = "Configurable unique player identification, duplicate prevention, and category participation limits")
public class TournamentRegistrationRuleController {

    private final TournamentRegistrationRuleService ruleService;

    public TournamentRegistrationRuleController(TournamentRegistrationRuleService ruleService) {
        this.ruleService = ruleService;
    }

    @GetMapping
    @Operation(summary = "Inspect unique player identification rules, category participation limits, and rule audit history")
    public TournamentRegistrationRuleService.TournamentRulesOverviewDto getRulesOverview(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return ruleService.getOverview(orgId, tournamentId);
    }

    @PostMapping("/preview-impact")
    @Operation(summary = "Dry-run conflict inspection before applying or changing registration/category rules")
    public TournamentRegistrationRuleService.RuleImpactPreviewDto previewImpact(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestBody TournamentRegistrationRuleService.UpdateTournamentRulesRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManagePermission(principal, orgId);
        return ruleService.previewImpact(orgId, tournamentId, request.uniqueIdentityRule(), request.categoryLimitRule());
    }

    @PutMapping
    @Operation(summary = "Update unique identification and category participation rules safely with audit logging")
    public TournamentRegistrationRuleService.TournamentRulesOverviewDto updateRules(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestBody TournamentRegistrationRuleService.UpdateTournamentRulesRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManagePermission(principal, orgId);
        return ruleService.updateRules(orgId, tournamentId, principal.userId(), request);
    }

    @DeleteMapping
    @Operation(summary = "Deactivate/reset custom registration or category rules safely")
    public TournamentRegistrationRuleService.TournamentRulesOverviewDto resetRules(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestParam(name = "domain", defaultValue = "ALL") String domain,
            @RequestParam(name = "confirmApply", defaultValue = "false") boolean confirmApply,
            @RequestParam(name = "reason", required = false) String reason,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManagePermission(principal, orgId);
        return ruleService.deactivateOrResetRules(orgId, tournamentId, principal.userId(), domain, confirmApply, reason);
    }

    private void requireTenantMembership(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied for organization.");
        }
    }

    private void requireManagePermission(AuthenticatedPrincipal principal, UUID orgId) {
        requireTenantMembership(principal, orgId);
        if (!principal.hasPermission("tournament.manage") && !principal.hasPermission("registration.manage")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing tournament.manage permission.");
        }
    }
}
