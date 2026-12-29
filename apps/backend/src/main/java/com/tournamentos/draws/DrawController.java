package com.tournamentos.draws;

import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ContentDisposition;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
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

    @GetMapping("/readiness")
    @Operation(summary = "Analyze category registrations and recommend draw configuration")
    public DrawService.DrawReadinessDto getReadiness(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return drawService.getDrawReadiness(orgId, tournamentId, categoryId);
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @Operation(summary = "Download print-ready A4/A3 Draw & Bracket PDF for this category")
    public ResponseEntity<byte[]> downloadCategoryDrawPdf(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @RequestParam(name = "pageSize", defaultValue = "A4") String pageSize,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        byte[] pdf = drawService.generateDrawPdf(orgId, tournamentId, categoryId, pageSize);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDisposition(ContentDisposition.attachment().filename("category_draw_" + pageSize.toLowerCase() + ".pdf").build());
        return ResponseEntity.ok().headers(headers).body(pdf);
    }

    @PostMapping("/separation-preview")
    @Operation(summary = "Preview draw separation groups and potential clashes before generating")
    public DrawService.SeparationPreviewDto previewSeparation(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @RequestBody(required = false) DrawService.SeparationPreviewRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return drawService.previewSeparation(orgId, tournamentId, categoryId, request);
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

    @PostMapping("/generate-plate")
    @Operation(summary = "Generate Plate / Consolation bracket from Round-1 losers of main knockout draw")
    public DrawService.DrawViewDto generatePlateBracket(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "draw.manage");
        return drawService.generatePlateBracket(orgId, tournamentId, categoryId, principal.userId());
    }

    @PostMapping("/swap")
    @Operation(summary = "Swap or move two draw slots (supports controlled published modification with confirmation)")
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

    @PostMapping("/manual")
    @Operation(summary = "Create an editable manual draw preserving custom participant order or blank slots")
    public DrawService.DrawViewDto createManualDraw(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @RequestBody(required = false) DrawService.ManualDrawRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "draw.manage");
        return drawService.createManualDraw(orgId, tournamentId, categoryId, principal.userId(), request);
    }

    @PostMapping("/unlock")
    @Operation(summary = "Unlock a published draw back to draft for audited adjustments")
    public DrawService.DrawViewDto unlockDraw(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @RequestBody DrawService.UnlockDrawRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "draw.manage");
        return drawService.unlockDraw(orgId, tournamentId, categoryId, principal.userId(), request);
    }

    @PostMapping("/assign-bye")
    @Operation(summary = "Manually assign a BYE to a Round-1 knockout slot")
    public DrawService.DrawViewDto assignBye(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @RequestBody DrawService.AssignByeRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "draw.manage");
        return drawService.assignBye(orgId, tournamentId, categoryId, principal.userId(), request);
    }

    @PostMapping("/participants/add")
    @Operation(summary = "Place an approved unplaced participant into a draw slot")
    public DrawService.DrawViewDto addParticipantToSlot(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @RequestBody DrawService.ParticipantSlotEditRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "draw.manage");
        return drawService.addParticipantToSlot(orgId, tournamentId, categoryId, principal.userId(), request);
    }

    @PostMapping("/participants/remove")
    @Operation(summary = "Remove a participant from a draw slot and convert slot to BYE")
    public DrawService.DrawViewDto removeParticipantFromSlot(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @RequestBody DrawService.ParticipantSlotEditRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "draw.manage");
        return drawService.removeParticipantFromSlot(orgId, tournamentId, categoryId, principal.userId(), request);
    }

    @PostMapping("/groups/reassign")
    @Operation(summary = "Move a participant to another competition group and rebuild group round-robin fixtures")
    public DrawService.DrawViewDto reassignGroupMember(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @RequestBody DrawService.ReassignGroupRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "draw.manage");
        return drawService.reassignGroupMember(orgId, tournamentId, categoryId, principal.userId(), request);
    }

    @GetMapping("/revisions")
    @Operation(summary = "Get draw modification audit revision history")
    public List<DrawService.DrawRevisionDto> listRevisions(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return drawService.listRevisions(orgId, tournamentId, categoryId);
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
