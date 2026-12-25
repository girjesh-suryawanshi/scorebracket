package com.tournamentos.scoring;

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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.UUID;

@RestController
@Tag(name = "Live Scoring", description = "Authoritative BWF live scoring, optimistic concurrency locks, STOMP & SSE")
public class ScoringController {

    private final ScoringService scoringService;
    private final ScoringStreamService streamService;

    public ScoringController(ScoringService scoringService, ScoringStreamService streamService) {
        this.scoringService = scoringService;
        this.streamService = streamService;
    }

    @GetMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/scoring")
    @Operation(summary = "List active and ready matches for live scoring dashboard")
    public ScoringService.LiveOverviewDto getOverview(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return scoringService.getTournamentScoringOverview(orgId, tournamentId);
    }

    @PostMapping("/api/v1/organizations/{orgId}/scoring/matches/{matchId}/start")
    @Operation(summary = "Start or resume scoring session for a match")
    public ScoringService.ScoringSessionDto startSession(
            @PathVariable UUID orgId,
            @PathVariable UUID matchId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireScoringManage(principal, orgId);
        return scoringService.startOrGetSession(orgId, matchId, principal.userId());
    }

    @GetMapping("/api/v1/organizations/{orgId}/scoring/matches/{matchId}")
    @Operation(summary = "Fetch current authoritative scoring snapshot & recent events")
    public ScoringService.ScoringSessionDto getSession(
            @PathVariable UUID orgId,
            @PathVariable UUID matchId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return scoringService.getSession(orgId, matchId);
    }

    @PostMapping("/api/v1/organizations/{orgId}/scoring/matches/{matchId}/commands")
    @Operation(summary = "Apply idempotent scoring command with expectedVersion concurrency lock")
    public ScoringService.ScoringSessionDto applyCommand(
            @PathVariable UUID orgId,
            @PathVariable UUID matchId,
            @RequestBody ScoringService.ScoreCommandRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireScoringManage(principal, orgId);
        return scoringService.applyCommand(orgId, matchId, principal.userId(), request);
    }

    @PostMapping("/api/v1/organizations/{orgId}/scoring/matches/{matchId}/lock")
    @Operation(summary = "Acquire or hand off scorer session lock")
    public ScoringService.ScoringSessionDto acquireLock(
            @PathVariable UUID orgId,
            @PathVariable UUID matchId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireScoringManage(principal, orgId);
        return scoringService.acquireOrHandoffLock(orgId, matchId, principal.userId());
    }

    @PostMapping("/api/v1/organizations/{orgId}/scoring/matches/{matchId}/shuttle")
    @Operation(summary = "Increment or decrement shuttlecocks used in match")
    public ScoringService.ScoringSessionDto adjustShuttle(
            @PathVariable UUID orgId,
            @PathVariable UUID matchId,
            @RequestParam(name = "delta", defaultValue = "1") int delta,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireScoringManage(principal, orgId);
        return scoringService.adjustShuttleCount(orgId, matchId, delta, principal.userId());
    }

    @GetMapping(value = "/api/v1/organizations/{orgId}/scoring/matches/{matchId}/scoresheet.pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @Operation(summary = "Download official printable Badminton Score Sheet PDF (BLANK, COMPLETED, or AUTO)")
    public ResponseEntity<byte[]> downloadScoreSheetPdf(
            @PathVariable UUID orgId,
            @PathVariable UUID matchId,
            @RequestParam(name = "mode", defaultValue = "AUTO") String mode,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        byte[] pdf = scoringService.generateScoreSheetPdf(orgId, matchId, mode);
        String suffix = "BLANK".equalsIgnoreCase(mode) ? "blank" : "scoresheet";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDisposition(ContentDisposition.attachment().filename("badminton_" + suffix + "_" + matchId.toString().substring(0, 8) + ".pdf").build());
        return ResponseEntity.ok().headers(headers).body(pdf);
    }

    @GetMapping("/api/v1/organizations/{orgId}/scoring/courts/{courtId}/display")
    @Operation(summary = "Get active court scoreboard display payload")
    public ScoringService.ScoringSessionDto getCourtDisplay(
            @PathVariable UUID orgId,
            @PathVariable UUID courtId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return scoringService.getCourtDisplay(orgId, courtId);
    }

    @GetMapping(value = "/api/v1/public/tournaments/{slug}/live-stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    @Operation(summary = "Public Server-Sent Events stream for live match scores")
    public SseEmitter publicLiveStream(@PathVariable String slug) {
        return streamService.subscribePublicStream(slug);
    }

    private void requireTenant(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Organization access denied.");
        }
    }

    private void requireScoringManage(AuthenticatedPrincipal principal, UUID orgId) {
        requireTenant(principal, orgId);
        if (!principal.hasPermission("scoring.command") && !principal.hasPermission("tournament.manage")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing scoring.command permission.");
        }
    }
}
