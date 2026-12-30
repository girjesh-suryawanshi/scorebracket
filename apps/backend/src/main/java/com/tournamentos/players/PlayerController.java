package com.tournamentos.players;

import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.time.Duration;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/players")
@Tag(name = "Players", description = "Organization athlete directory, minor consent, and CSV bulk import")
public class PlayerController {

    private final PlayerService playerService;

    public PlayerController(PlayerService playerService) {
        this.playerService = playerService;
    }

    @GetMapping
    @Operation(summary = "List players scoped to active organization")
    public List<PlayerService.PlayerDto> listPlayers(
            @PathVariable UUID orgId,
            @RequestParam(name = "q", required = false) String q,
            @RequestParam(name = "status", required = false) String status,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return playerService.listPlayers(orgId, q, status);
    }

    @GetMapping("/{playerId}")
    @Operation(summary = "Get athlete profile and guardian consent status")
    public PlayerService.PlayerDto getPlayer(
            @PathVariable UUID orgId,
            @PathVariable UUID playerId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return playerService.getPlayer(orgId, playerId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Add player to organization directory")
    public PlayerService.PlayerDto createPlayer(
            @PathVariable UUID orgId,
            @Valid @RequestBody PlayerService.CreatePlayerRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return playerService.create(orgId, principal.userId(), request);
    }

    @PatchMapping("/{playerId}")
    @Operation(summary = "Update player profile or verification status")
    public PlayerService.PlayerDto updatePlayer(
            @PathVariable UUID orgId,
            @PathVariable UUID playerId,
            @RequestParam(name = "verificationStatus", required = false) String verificationStatus,
            @Valid @RequestBody PlayerService.CreatePlayerRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return playerService.update(orgId, playerId, principal.userId(), request, verificationStatus);
    }

    @PostMapping("/bulk-action")
    @Operation(summary = "Bulk verify or reject pending players in the organization directory")
    public PlayerService.BulkPlayerActionResultDto bulkAction(
            @PathVariable UUID orgId,
            @RequestBody PlayerService.BulkPlayerActionRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return playerService.bulkAction(orgId, principal.userId(), request);
    }

    @PostMapping("/{playerId}/verify")
    @Operation(summary = "Mark individual player as verified")
    public PlayerService.PlayerDto verifyPlayer(
            @PathVariable UUID orgId,
            @PathVariable UUID playerId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return playerService.updateVerificationStatus(orgId, playerId, principal.userId(), "VERIFIED", null);
    }

    @PostMapping("/{playerId}/reject")
    @Operation(summary = "Reject individual player verification")
    public PlayerService.PlayerDto rejectPlayer(
            @PathVariable UUID orgId,
            @PathVariable UUID playerId,
            @RequestBody(required = false) PlayerService.StatusReasonRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return playerService.updateVerificationStatus(
                orgId, playerId, principal.userId(), "REJECTED", request != null ? request.reason() : null
        );
    }

    @DeleteMapping("/{playerId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete or safely archive an athlete from the organization directory")
    public void deletePlayer(
            @PathVariable UUID orgId,
            @PathVariable UUID playerId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        playerService.deletePlayer(orgId, playerId, principal.userId());
    }

    @PostMapping(value = "/{playerId}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload or replace player portrait photograph")
    public PlayerService.PlayerDto uploadPlayerPhoto(
            @PathVariable UUID orgId,
            @PathVariable UUID playerId,
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) throws IOException {
        requirePermission(principal, orgId, "registration.manage");
        return playerService.uploadPhoto(
                orgId, playerId, principal.userId(),
                file.getOriginalFilename(), file.getContentType(), file.getBytes()
        );
    }

    @GetMapping("/{playerId}/photo")
    @Operation(summary = "Fetch player portrait photograph")
    public ResponseEntity<byte[]> getPlayerPhoto(
            @PathVariable UUID orgId,
            @PathVariable UUID playerId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        var loaded = playerService.loadPhoto(orgId, playerId);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePrivate())
                .header(HttpHeaders.CONTENT_TYPE, loaded.mimeType())
                .body(loaded.bytes());
    }

    @GetMapping("/{playerId}/stats")
    @Operation(summary = "Get player ELO rating history and head-to-head match records")
    public PlayerService.PlayerStatsDto getPlayerStats(
            @PathVariable UUID orgId,
            @PathVariable UUID playerId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return playerService.getPlayerStatsAndHeadToHead(orgId, playerId);
    }

    @PostMapping("/{playerId}/consent")
    @Operation(summary = "Record minor guardian consent")
    public PlayerService.PlayerDto recordConsent(
            @PathVariable UUID orgId,
            @PathVariable UUID playerId,
            @Valid @RequestBody PlayerService.ConsentRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            HttpServletRequest httpRequest
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return playerService.recordConsent(orgId, playerId, principal.userId(), request, httpRequest.getRemoteAddr());
    }

    @GetMapping("/import/template")
    @Operation(summary = "Download sample player directory CSV template")
    public ResponseEntity<byte[]> downloadDirectoryTemplate(
            @PathVariable UUID orgId,
            @RequestParam(name = "format", defaultValue = "DIRECTORY") String format,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        String csv = "full_name,email,phone,gender,club_name\n"
                + "Aarav Sharma,aarav.sample@club.test,+919826000001,MALE,City Sports Club\n"
                + "Ananya Joshi,ananya.sample@club.test,+919826000002,FEMALE,Metro Badminton Academy\n";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(new MediaType("text", "csv", java.nio.charset.StandardCharsets.UTF_8));
        headers.setContentDisposition(ContentDisposition.attachment().filename("sample_players_directory.csv").build());
        return ResponseEntity.ok().headers(headers).body(csv.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    @PostMapping(value = "/import/preview", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Dry-run CSV bulk player import validation with formula/XSS sanitization")
    public PlayerService.ImportPreviewResponse previewImport(
            @PathVariable UUID orgId,
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) throws IOException {
        requirePermission(principal, orgId, "registration.manage");
        return playerService.previewCsvImport(orgId, file.getBytes());
    }

    @PostMapping(value = "/import/commit", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Commit validated rows from CSV bulk player import")
    public PlayerService.ImportPreviewResponse commitImport(
            @PathVariable UUID orgId,
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) throws IOException {
        requirePermission(principal, orgId, "registration.manage");
        return playerService.commitCsvImport(orgId, principal.userId(), file.getBytes());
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
