package com.tournamentos.certificates;

import com.tournamentos.audit.AuditService;
import com.tournamentos.results.ResultsService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class CertificateService {

    private final CertificateTemplateRepository templateRepo;
    private final CertificateRepository certRepo;
    private final ResultsService resultsService;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;

    public CertificateService(
            CertificateTemplateRepository templateRepo,
            CertificateRepository certRepo,
            ResultsService resultsService,
            AuditService auditService,
            JdbcTemplate jdbcTemplate
    ) {
        this.templateRepo = templateRepo;
        this.certRepo = certRepo;
        this.resultsService = resultsService;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
    }

    public record TemplateDto(
            UUID id,
            String name,
            String templateType,
            String titleText,
            String subtitleText,
            String primaryColor,
            String accentColor,
            boolean showQr,
            String directorLabel,
            String refereeLabel,
            String status
    ) {}

    public record CertificateDto(
            UUID id,
            UUID categoryId,
            String verificationCode,
            String recipientName,
            String awardTitle,
            String categoryName,
            String status,
            String revokedReason,
            Instant issuedAt,
            Instant revokedAt
    ) {}

    public record CertificatesWorkspaceDto(
            UUID tournamentId,
            String tournamentName,
            List<TemplateDto> templates,
            List<CertificateDto> certificates,
            int totalIssued,
            int revokedCount
    ) {}

    public record CertificateVerifyDto(
            boolean valid,
            String status,
            String verificationCode,
            String recipientName,
            String awardTitle,
            String tournamentName,
            String categoryName,
            String organizationName,
            Instant issuedAt,
            String revokedReason
    ) {}

    public record SaveTemplateRequest(
            UUID id,
            String name,
            String templateType,
            String titleText,
            String subtitleText,
            String primaryColor,
            String accentColor,
            Boolean showQr,
            String directorLabel,
            String refereeLabel
    ) {}

    public record BulkIssueRequest(UUID templateId, String scope, UUID categoryId) {}

    @Transactional(readOnly = true)
    public CertificatesWorkspaceDto getWorkspace(UUID orgId, UUID tournamentId) {
        String tName = requireTournamentName(orgId, tournamentId);
        List<TemplateDto> templates = templateRepo.findByTournamentIdAndOrganizationIdOrderByNameAsc(tournamentId, orgId)
                .stream().map(this::toTemplateDto).toList();
        List<CertificateDto> certs = certRepo.findByTournamentIdAndOrganizationIdOrderByIssuedAtDesc(tournamentId, orgId)
                .stream().map(this::toCertDto).toList();
        int revoked = (int) certs.stream().filter(c -> "REVOKED".equals(c.status())).count();
        return new CertificatesWorkspaceDto(tournamentId, tName, templates, certs, certs.size(), revoked);
    }

    @Transactional
    public TemplateDto saveTemplate(UUID orgId, UUID tournamentId, UUID actorUserId, SaveTemplateRequest req) {
        requireTournamentName(orgId, tournamentId);
        if (req == null || req.name() == null || req.name().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Template name is required.");
        }
        CertificateTemplateEntity tpl = (req.id() != null)
                ? templateRepo.findByIdAndOrganizationId(req.id(), orgId)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Template not found."))
                : new CertificateTemplateEntity();
        tpl.setOrganizationId(orgId);
        tpl.setTournamentId(tournamentId);
        tpl.setName(req.name().trim());
        if (req.templateType() != null && !req.templateType().isBlank()) tpl.setTemplateType(req.templateType().trim().toUpperCase());
        if (req.titleText() != null && !req.titleText().isBlank()) tpl.setTitleText(req.titleText().trim());
        if (req.subtitleText() != null && !req.subtitleText().isBlank()) tpl.setSubtitleText(req.subtitleText().trim());
        if (req.primaryColor() != null && !req.primaryColor().isBlank()) tpl.setPrimaryColor(req.primaryColor().trim());
        if (req.accentColor() != null && !req.accentColor().isBlank()) tpl.setAccentColor(req.accentColor().trim());
        if (req.showQr() != null) tpl.setShowQr(req.showQr());
        if (req.directorLabel() != null && !req.directorLabel().isBlank()) tpl.setDirectorLabel(req.directorLabel().trim());
        if (req.refereeLabel() != null && !req.refereeLabel().isBlank()) tpl.setRefereeLabel(req.refereeLabel().trim());

        CertificateTemplateEntity saved = templateRepo.saveAndFlush(tpl);
        auditService.record(orgId, actorUserId, "CERTIFICATE_TEMPLATE_SAVED", "CertificateTemplate", saved.getId().toString(), "{}");
        return toTemplateDto(saved);
    }

    @Transactional
    public CertificatesWorkspaceDto bulkIssue(UUID orgId, UUID tournamentId, UUID actorUserId, BulkIssueRequest req) {
        requireTournamentName(orgId, tournamentId);
        CertificateTemplateEntity tpl = ensureTemplate(orgId, tournamentId, req != null ? req.templateId() : null);

        ResultsService.TournamentResultsDto res = resultsService.getTournamentResults(orgId, tournamentId);
        String scope = req != null && req.scope() != null ? req.scope().trim().toUpperCase() : "PODIUM";

        for (ResultsService.CategoryResultsDto cat : res.categories()) {
            if (req != null && req.categoryId() != null && !req.categoryId().equals(cat.categoryId())) continue;
            for (ResultsService.StandingDto st : cat.standings()) {
                if ("PODIUM".equals(scope) && st.rankPosition() > 3) continue;
                String award = "PODIUM".equals(scope) ? st.awardLabel() : "Participant";
                if (!certRepo.existsByTournamentIdAndRegistrationIdAndAwardTitle(tournamentId, st.registrationId(), award)) {
                    CertificateEntity cert = new CertificateEntity();
                    cert.setOrganizationId(orgId);
                    cert.setTournamentId(tournamentId);
                    cert.setCategoryId(cat.categoryId());
                    cert.setRegistrationId(st.registrationId());
                    cert.setTemplateId(tpl.getId());
                    cert.setVerificationCode("TOS-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
                    cert.setRecipientName(st.participantName());
                    cert.setAwardTitle(award);
                    cert.setCategoryName(cat.categoryName());
                    cert.setStatus("ISSUED");
                    cert.setIssuedByUserId(actorUserId);
                    certRepo.saveAndFlush(cert);
                }
            }
        }

        auditService.record(orgId, actorUserId, "CERTIFICATES_ISSUED", "Tournament", tournamentId.toString(),
                "{\"scope\":\"" + scope + "\"}");
        return getWorkspace(orgId, tournamentId);
    }

    @Transactional
    public CertificatesWorkspaceDto revoke(UUID orgId, UUID tournamentId, UUID certId, String reason, UUID actorUserId) {
        CertificateEntity cert = certRepo.findByIdAndOrganizationId(certId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Certificate not found."));
        cert.setStatus("REVOKED");
        cert.setRevokedReason(reason != null && !reason.isBlank() ? reason.trim() : "Revoked by organizer");
        cert.setRevokedAt(Instant.now());
        certRepo.saveAndFlush(cert);

        auditService.record(orgId, actorUserId, "CERTIFICATE_REVOKED", "Certificate", certId.toString(),
                "{\"code\":\"" + cert.getVerificationCode() + "\"}");
        return getWorkspace(orgId, tournamentId);
    }

    @Transactional(readOnly = true)
    public byte[] renderPdf(UUID orgId, UUID tournamentId, UUID certId) {
        String tName = requireTournamentName(orgId, tournamentId);
        CertificateEntity cert = certRepo.findByIdAndOrganizationId(certId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Certificate not found."));
        CertificateTemplateEntity tpl = cert.getTemplateId() != null
                ? templateRepo.findByIdAndOrganizationId(cert.getTemplateId(), orgId).orElse(null) : null;

        String title = tpl != null ? tpl.getTitleText() : "Certificate of Achievement";
        String sub = tpl != null ? tpl.getSubtitleText() : "Awarded for outstanding performance";
        String pri = tpl != null ? tpl.getPrimaryColor() : "#0755FF";
        String acc = tpl != null ? tpl.getAccentColor() : "#F4B400";
        String dir = tpl != null ? tpl.getDirectorLabel() : "Tournament Director";
        String ref = tpl != null ? tpl.getRefereeLabel() : "Chief Referee";
        boolean qr = tpl == null || tpl.isShowQr();

        return CertificatePdfGenerator.generatePdf(
                title, sub, tName, cert.getRecipientName(), cert.getAwardTitle(), cert.getCategoryName(),
                cert.getVerificationCode(), "/verify/" + cert.getVerificationCode(),
                pri, acc, dir, ref, qr
        );
    }

    @Transactional(readOnly = true)
    public CertificateVerifyDto verifyPublic(String verificationCode) {
        CertificateEntity cert = certRepo.findByVerificationCodeIgnoreCase(verificationCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Certificate not found."));
        Map<String, Object> meta = jdbcTemplate.queryForMap("""
                SELECT t.name AS t_name, o.name AS o_name
                FROM tournaments t
                JOIN organizations o ON o.id = t.organization_id
                WHERE t.id = ?
                """, cert.getTournamentId());
        return new CertificateVerifyDto(
                "ISSUED".equalsIgnoreCase(cert.getStatus()),
                cert.getStatus(),
                cert.getVerificationCode(),
                cert.getRecipientName(),
                cert.getAwardTitle(),
                (String) meta.get("t_name"),
                cert.getCategoryName(),
                (String) meta.get("o_name"),
                cert.getIssuedAt(),
                cert.getRevokedReason()
        );
    }

    private CertificateTemplateEntity ensureTemplate(UUID orgId, UUID tournamentId, UUID requestedId) {
        if (requestedId != null) {
            return templateRepo.findByIdAndOrganizationId(requestedId, orgId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Template not found."));
        }
        List<CertificateTemplateEntity> existing = templateRepo.findByTournamentIdAndOrganizationIdOrderByNameAsc(tournamentId, orgId);
        if (!existing.isEmpty()) return existing.get(0);
        CertificateTemplateEntity def = new CertificateTemplateEntity();
        def.setOrganizationId(orgId);
        def.setTournamentId(tournamentId);
        def.setName("Default Winner Certificate");
        return templateRepo.saveAndFlush(def);
    }

    private String requireTournamentName(UUID orgId, UUID tournamentId) {
        List<String> names = jdbcTemplate.queryForList(
                "SELECT name FROM tournaments WHERE id = ? AND organization_id = ?", String.class, tournamentId, orgId);
        if (names.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found.");
        return names.get(0);
    }

    private TemplateDto toTemplateDto(CertificateTemplateEntity t) {
        return new TemplateDto(t.getId(), t.getName(), t.getTemplateType(), t.getTitleText(), t.getSubtitleText(),
                t.getPrimaryColor(), t.getAccentColor(), t.isShowQr(), t.getDirectorLabel(), t.getRefereeLabel(), t.getStatus());
    }

    private CertificateDto toCertDto(CertificateEntity c) {
        return new CertificateDto(c.getId(), c.getCategoryId(), c.getVerificationCode(), c.getRecipientName(),
                c.getAwardTitle(), c.getCategoryName(), c.getStatus(), c.getRevokedReason(), c.getIssuedAt(), c.getRevokedAt());
    }
}
