package com.tournamentos.certificates;

import com.tournamentos.shared.AuthenticatedPrincipal;
import com.tournamentos.shared.PublicFileAssetHelper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@Tag(name = "Certificates", description = "Multi-template PDFBox + ZXing QR certificates, asset uploads, bulk ZIP & public verification")
public class CertificateController {

    private final CertificateService certService;

    public CertificateController(CertificateService certService) {
        this.certService = certService;
    }

    @GetMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/certificates")
    @Operation(summary = "List presets, saved templates, eligible players, and issued certificates")
    public CertificateService.CertificatesWorkspaceDto getWorkspace(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return certService.getWorkspace(orgId, tournamentId);
    }

    @GetMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/certificates/presets")
    @Operation(summary = "List curated certificate presets grouped by Winner, Runner-Up, Participation")
    public List<CertificateService.CertificatePresetDto> listPresets(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        return certService.listPresets();
    }

    @PostMapping(
            value = "/api/v1/organizations/{orgId}/tournaments/{tournamentId}/certificates/assets",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    @Operation(summary = "Upload organization logo, tournament logo, or player photograph for certificates")
    public PublicFileAssetHelper.UploadedAssetDto uploadAsset(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestParam(name = "kind", defaultValue = "ORG_LOGO") String kind,
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) throws IOException {
        requireManage(principal, orgId);
        return certService.uploadAsset(orgId, tournamentId, principal.userId(), kind,
                file.getOriginalFilename(), file.getContentType(), file.getBytes());
    }

    @GetMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/certificates/assets/{assetId}")
    @Operation(summary = "Fetch organization certificate asset bytes for live preview")
    public ResponseEntity<byte[]> viewAsset(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID assetId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        var loaded = certService.loadAsset(orgId, assetId);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(loaded.mimeType()))
                .cacheControl(CacheControl.noCache())
                .body(loaded.bytes());
    }

    @PostMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/certificates/templates")
    @Operation(summary = "Create or update a customized certificate template")
    public CertificateService.TemplateDto saveTemplate(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestBody CertificateService.SaveTemplateRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return certService.saveTemplate(orgId, tournamentId, principal.userId(), request);
    }

    @PostMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/certificates/templates/{sourceTemplateId}/apply")
    @Operation(summary = "Apply/clone an organization reusable template to this tournament")
    public CertificateService.TemplateDto applyReusableTemplate(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID sourceTemplateId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return certService.cloneTemplateToTournament(orgId, tournamentId, principal.userId(), sourceTemplateId);
    }

    @DeleteMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/certificates/templates/{templateId}")
    @Operation(summary = "Delete a custom certificate template without affecting issued certificates")
    public void deleteTemplate(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID templateId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        certService.deleteTemplate(orgId, tournamentId, templateId, principal.userId());
    }

    @PostMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/certificates/issue")
    @Operation(summary = "Bulk or selectively issue certificates for podium winners, runners-up, or participants")
    public CertificateService.CertificatesWorkspaceDto bulkIssue(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestBody(required = false) CertificateService.BulkIssueRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return certService.bulkIssue(orgId, tournamentId, principal.userId(), request);
    }

    @PostMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/certificates/{certId}/regenerate")
    @Operation(summary = "Regenerate certificate metadata/template/photo after authorized corrections")
    public CertificateService.CertificatesWorkspaceDto regenerate(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID certId,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        UUID templateId = body != null && body.get("templateId") != null && !body.get("templateId").isBlank()
                ? UUID.fromString(body.get("templateId")) : null;
        UUID photoId = body != null && body.get("playerPhotoAssetId") != null && !body.get("playerPhotoAssetId").isBlank()
                ? UUID.fromString(body.get("playerPhotoAssetId")) : null;
        return certService.regenerate(orgId, tournamentId, certId, templateId, photoId, principal.userId());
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

    @PostMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/certificates/{certId}/share")
    @Operation(summary = "Record certificate WhatsApp/native share initiation or confirmation")
    public CertificateService.CertificatesWorkspaceDto recordShare(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID certId,
            @RequestBody(required = false) CertificateService.ShareCertificateRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireManage(principal, orgId);
        return certService.recordShareEvent(orgId, tournamentId, certId, request, principal.userId());
    }

    @GetMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/certificates/{certId}/pdf")
    @Operation(summary = "Download printable A4 PDF certificate with embedded ZXing QR code")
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

    @GetMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/certificates/download-zip")
    @Operation(summary = "Bulk download all issued certificates as a ZIP archive of printable PDFs")
    public ResponseEntity<byte[]> downloadZip(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenant(principal, orgId);
        byte[] zip = certService.renderBulkZip(orgId, tournamentId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"certificates-" + tournamentId + ".zip\"")
                .contentType(MediaType.parseMediaType("application/zip"))
                .body(zip);
    }

    @GetMapping("/api/v1/public/certificates/verify/{code}")
    @Operation(summary = "Verify certificate authenticity publicly by verification code")
    public CertificateService.CertificateVerifyDto verifyPublic(@PathVariable String code) {
        return certService.verifyPublic(code);
    }

    @GetMapping("/api/v1/public/certificates/verify/{code}/pdf")
    @Operation(summary = "Download or view verified A4 PDF certificate publicly without login")
    public ResponseEntity<byte[]> downloadPublicPdf(
            @PathVariable String code,
            @RequestParam(name = "download", defaultValue = "true") boolean download
    ) {
        byte[] pdf = certService.renderPublicPdf(code);
        String disposition = (download ? "attachment" : "inline") + "; filename=\"certificate-" + code + ".pdf\"";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition)
                .cacheControl(CacheControl.noStore())
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdf);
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
