package com.tournamentos.tournaments;

import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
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
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/tournaments")
@Tag(name = "Tournaments", description = "Multi-step tournament authoring, lifecycle, staff, and duplication")
public class TournamentController {

    private final TournamentService tournamentService;

    public TournamentController(TournamentService tournamentService) {
        this.tournamentService = tournamentService;
    }

    @GetMapping
    @Operation(summary = "List tournaments scoped to active organization")
    public List<TournamentService.TournamentSummaryDto> listTournaments(
            @PathVariable UUID orgId,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "q", required = false) String search,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return tournamentService.listForOrganization(orgId, status, search);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a new tournament draft")
    public TournamentService.TournamentDetailDto createTournament(
            @PathVariable UUID orgId,
            @Valid @RequestBody TournamentService.CreateTournamentRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "tournament.create");
        return tournamentService.create(orgId, principal.userId(), request);
    }

    @GetMapping("/{tournamentId}")
    @Operation(summary = "Get tournament overview details, categories, staff, and readiness checklist")
    public TournamentService.TournamentDetailDto getTournament(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return tournamentService.getDetail(orgId, tournamentId);
    }

    @PatchMapping("/{tournamentId}")
    @Operation(summary = "Save incremental wizard step or settings updates")
    public TournamentService.TournamentDetailDto updateTournament(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @Valid @RequestBody TournamentService.UpdateTournamentRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "tournament.manage");
        return tournamentService.update(orgId, tournamentId, principal.userId(), request);
    }

    @DeleteMapping("/{tournamentId}")
    @Operation(summary = "Delete an empty tournament or safely archive one with existing activity")
    public TournamentService.DeleteTournamentResponse deleteTournament(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "tournament.manage");
        return tournamentService.deleteOrArchive(orgId, tournamentId, principal.userId());
    }

    @PostMapping("/{tournamentId}/transition")
    @Operation(summary = "Transition tournament lifecycle status with completeness validation")
    public TournamentService.TournamentDetailDto transitionTournament(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @Valid @RequestBody TournamentService.TransitionRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "tournament.manage");
        return tournamentService.transition(orgId, tournamentId, principal.userId(), request);
    }

    @PostMapping("/{tournamentId}/duplicate")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Duplicate tournament structure and categories only into a fresh DRAFT")
    public TournamentService.TournamentDetailDto duplicateTournament(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "tournament.create");
        return tournamentService.duplicate(orgId, tournamentId, principal.userId());
    }

    @PostMapping(value = "/{tournamentId}/banner", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload tournament banner image")
    public TournamentService.TournamentDetailDto uploadBanner(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) throws IOException {
        requirePermission(principal, orgId, "tournament.manage");
        return tournamentService.uploadBanner(
                orgId, tournamentId, principal.userId(),
                file.getOriginalFilename(), file.getContentType(), file.getBytes()
        );
    }

    @GetMapping("/{tournamentId}/banner")
    @Operation(summary = "Fetch tournament banner image")
    public ResponseEntity<byte[]> getBanner(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        var asset = tournamentService.loadBanner(orgId, tournamentId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_TYPE, asset.mimeType())
                .body(asset.bytes());
    }

    @GetMapping("/{tournamentId}/staff")
    @Operation(summary = "List assigned tournament staff")
    public List<TournamentService.StaffMemberDto> listStaff(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return tournamentService.listStaff(orgId, tournamentId);
    }

    @PostMapping("/{tournamentId}/staff")
    @Operation(summary = "Assign an organization member to a tournament operational role")
    public List<TournamentService.StaffMemberDto> assignStaff(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @Valid @RequestBody TournamentService.AssignStaffRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "tournament.manage");
        return tournamentService.assignStaff(orgId, tournamentId, principal.userId(), request);
    }

    @DeleteMapping("/{tournamentId}/staff/{staffId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Remove a staff assignment from a tournament")
    public void removeStaff(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID staffId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "tournament.manage");
        tournamentService.removeStaff(orgId, tournamentId, staffId, principal.userId());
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
