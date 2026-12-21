package com.tournamentos.draws;

import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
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
@RequestMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/categories/{categoryId}/draws")
@Tag(name = "Draws", description = "Reproducible badminton knockout, round-robin, and group-to-knockout draws")
public class DrawController {

    private final DrawService drawService;

    public DrawController(DrawService drawService) {
        this.drawService = drawService;
    }

    @GetMapping
    @Operation(summary = "Get current draw, groups, bracket matches, and reproducibility metadata")
    public ResponseEntity<DrawService.DrawViewDto> getDraw(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        DrawService.DrawViewDto draw = drawService.getDraw(orgId, tournamentId, categoryId);
        return draw == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(draw);
    }

    @PostMapping("/generate")
    @Operation(summary = "Generate a reproducible draw version (Knockout, Round Robin, Group-to-Knockout)")
    public DrawService.DrawViewDto generateDraw(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @RequestBody(required = false) DrawService.GenerateDrawRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "draw.manage");
        return drawService.generateDraw(orgId, tournamentId, categoryId, principal.userId(), request);
    }

    @PostMapping("/swap")
    @Operation(summary = "Swap two draw slots prior to publication")
    public DrawService.DrawViewDto swapSlots(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @RequestBody DrawService.SwapSlotsRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "draw.manage");
        return drawService.swapSlots(orgId, tournamentId, categoryId, principal.userId(), request);
    }

    @PostMapping("/publish")
    @Operation(summary = "Publish draw version and lock pre-publish slot edits")
    public DrawService.DrawViewDto publishDraw(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "draw.manage");
        return drawService.publishDraw(orgId, tournamentId, categoryId, principal.userId());
    }

    @PostMapping("/matches/{matchId}/advance")
    @Operation(summary = "Advance match winner idempotently along bracket dependencies")
    public DrawService.DrawMatchDto advanceWinner(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @PathVariable UUID matchId,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "draw.manage");
        int winnerSlot = ((Number) body.getOrDefault("winnerSlot", 1)).intValue();
        String score = body.get("scoreSummary") != null ? String.valueOf(body.get("scoreSummary")) : null;
        return drawService.advanceMatchWinner(orgId, matchId, winnerSlot, score, principal.userId());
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
