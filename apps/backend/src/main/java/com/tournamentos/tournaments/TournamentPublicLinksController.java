package com.tournamentos.tournaments;

import com.tournamentos.audit.AuditService;
import com.tournamentos.shared.AuthenticatedPrincipal;
import com.tournamentos.shared.PublicLinkSupport;
import com.tournamentos.shared.QrCodeUtil;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/public-links")
public class TournamentPublicLinksController {

    private final TournamentService tournamentService;
    private final PublicLinkSupport linkSupport;
    private final AuditService auditService;

    public TournamentPublicLinksController(
            TournamentService tournamentService,
            PublicLinkSupport linkSupport,
            AuditService auditService
    ) {
        this.tournamentService = tournamentService;
        this.linkSupport = linkSupport;
        this.auditService = auditService;
    }

    @GetMapping
    public List<PublicLinkSupport.PublicLinkDto> list(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        tournamentService.getDetail(orgId, tournamentId);
        return linkSupport.listForTournament(orgId, tournamentId);
    }

    @PostMapping("/{linkType}/ensure")
    public PublicLinkSupport.PublicLinkDto ensure(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable String linkType,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        tournamentService.getDetail(orgId, tournamentId);
        var dto = linkSupport.ensureActiveLink(orgId, tournamentId, linkType, principal.userId());
        auditService.record(orgId, principal.userId(), "PUBLIC_LINK_ENSURED", "PUBLIC_LINK", dto.id().toString(),
                "{\"type\":\"" + dto.linkType() + "\"}");
        return dto;
    }

    @PostMapping("/{linkType}/regenerate")
    public PublicLinkSupport.PublicLinkDto regenerate(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable String linkType,
            @RequestBody(required = false) PublicLinkSupport.UpdateLinkConfigRequest body,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        tournamentService.getDetail(orgId, tournamentId);
        var dto = linkSupport.regenerateLink(orgId, tournamentId, linkType, body, principal.userId());
        auditService.record(orgId, principal.userId(), "PUBLIC_LINK_REGENERATED", "PUBLIC_LINK", dto.id().toString(),
                "{\"type\":\"" + dto.linkType() + "\"}");
        return dto;
    }

    @PatchMapping("/{linkType}")
    public PublicLinkSupport.PublicLinkDto updateConfig(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable String linkType,
            @RequestBody PublicLinkSupport.UpdateLinkConfigRequest body,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        tournamentService.getDetail(orgId, tournamentId);
        var dto = linkSupport.updateConfig(orgId, tournamentId, linkType, body);
        auditService.record(orgId, principal.userId(), "PUBLIC_LINK_UPDATED", "PUBLIC_LINK", dto.id().toString(),
                "{\"type\":\"" + dto.linkType() + "\",\"active\":" + dto.active() + "}");
        return dto;
    }

    @PostMapping("/{linkType}/revoke")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revoke(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable String linkType,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        tournamentService.getDetail(orgId, tournamentId);
        linkSupport.revokeLink(orgId, tournamentId, linkType);
        auditService.record(orgId, principal.userId(), "PUBLIC_LINK_REVOKED", "TOURNAMENT", tournamentId.toString(),
                "{\"type\":\"" + linkType.toUpperCase() + "\"}");
    }

    @GetMapping(value = "/{linkType}/qr.png", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<byte[]> qrPng(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable String linkType,
            @RequestParam(name = "origin", required = false) String origin,
            HttpServletRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        tournamentService.getDetail(orgId, tournamentId);
        var link = linkSupport.ensureActiveLink(orgId, tournamentId, linkType, principal.userId());
        String baseOrigin = (origin != null && !origin.isBlank())
                ? origin.replaceAll("/$", "")
                : (request.getScheme() + "://" + request.getServerName()
                        + ((request.getServerPort() == 80 || request.getServerPort() == 443) ? "" : ":" + request.getServerPort()));
        byte[] png = QrCodeUtil.generatePng(baseOrigin + link.sharePath(), 360);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + link.linkType().toLowerCase() + "-qr.png\"")
                .contentType(MediaType.IMAGE_PNG)
                .body(png);
    }

    private void requireTenant(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied for organization.");
        }
    }

    private void requireManage(AuthenticatedPrincipal principal, UUID orgId) {
        requireTenant(principal, orgId);
        if (!principal.hasPermission("tournament.manage") && !principal.hasPermission("registration.manage")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing tournament.manage or registration.manage permission.");
        }
    }
}
