package com.tournamentos.certificates;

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
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.UUID;

@RestController
@Tag(name = "Certificates", description = "Branded PDFBox + ZXing QR certificates and public verification")
public class CertificateController {

    private final CertificateService certService;

    public CertificateController(CertificateService certService) {
        this.certService = certService;
    }

    @GetMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/certificates")
    @Operation(summary = "List templates and issued certificates for tournament")
    public CertificateService.CertificatesWorkspaceDto getWorkspace(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return certService.getWorkspace(orgId, tournamentId);
    }

    @PostMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/certificates/templates")
    @Operation(summary = "Create or update a branded certificate template")
    public CertificateService.TemplateDto saveTemplate(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestBody CertificateService.SaveTemplateRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return certService.saveTemplate(orgId, tournamentId, principal.userId(), request);
    }

    @PostMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/certificates/issue")
    @Operation(summary = "Bulk issue certificates for podium winners or all participants")
    public CertificateService.CertificatesWorkspaceDto bulkIssue(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestBody(required = false) CertificateService.BulkIssueRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return certService.bulkIssue(orgId, tournamentId, principal.userId(), request);
    }

    @PostMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/certificates/{certId}/revoke")
    @Operation(summary = "Revoke an issued certificate")
    public CertificateService.CertificatesWorkspaceDto revoke(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID certId,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return certService.revoke(orgId, tournamentId, certId, body != null ? body.get("reason") : null, principal.userId());
    }

    @GetMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/certificates/{certId}/pdf")
    @Operation(summary = "Download printable PDF certificate with embedded ZXing QR code")
    public ResponseEntity<byte[]> downloadPdf(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID certId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        byte[] pdf = certService.renderPdf(orgId, tournamentId, certId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"certificate-" + certId + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdf);
    }

    @GetMapping("/api/v1/public/certificates/verify/{code}")
    @Operation(summary = "Verify certificate authenticity publicly by verification code")
    public CertificateService.CertificateVerifyDto verifyPublic(@PathVariable String code) {
        return certService.verifyPublic(code);
    }

    private void requireTenant(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Organization access denied.");
        }
    }

    private void requireManage(AuthenticatedPrincipal principal, UUID orgId) {
        requireTenant(principal, orgId);
        if (!principal.hasPermission("tournament.manage")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing tournament.manage permission.");
        }
    }
}
