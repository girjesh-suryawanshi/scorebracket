package com.tournamentos.certificates;

import com.tournamentos.audit.AuditService;
import com.tournamentos.results.ResultsService;
import com.tournamentos.shared.PublicFileAssetHelper;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

@Service
public class CertificateService {

    private final CertificateTemplateRepository templateRepo;
    private final CertificateRepository certRepo;
    private final ResultsService resultsService;
    private final AuditService auditService;
    private final PublicFileAssetHelper assetHelper;
    private final JdbcTemplate jdbcTemplate;

    public CertificateService(
            CertificateTemplateRepository templateRepo,
            CertificateRepository certRepo,
            ResultsService resultsService,
            AuditService auditService,
            PublicFileAssetHelper assetHelper,
            JdbcTemplate jdbcTemplate
    ) {
        this.templateRepo = templateRepo;
        this.certRepo = certRepo;
        this.resultsService = resultsService;
        this.auditService = auditService;
        this.assetHelper = assetHelper;
        this.jdbcTemplate = jdbcTemplate;
    }

    public record CertificatePresetDto(
            String templateType,
            String presetKey,
            String name,
            String description,
            String titleText,
            String subtitleText,
            String primaryColor,
            String accentColor,
            String backgroundStyle,
            String fontFamily
    ) {}

    public record EligibleRecipientDto(
            UUID registrationId,
            UUID categoryId,
            String categoryName,
            String participantName,
            int rankPosition,
            String awardLabel,
            String suggestedType,
            UUID existingPhotoAssetId,
            boolean alreadyIssued
    ) {}

    public record TemplateDto(
            UUID id,
            String name,
            String templateType,
            String presetKey,
            String orientation,
            String backgroundStyle,
            String fontFamily,
            String fontSizeScale,
            String textAlignment,
            String titleText,
            String subtitleText,
            String primaryColor,
            String accentColor,
            boolean showQr,
            boolean includePlayerPhoto,
            UUID orgLogoAssetId,
            UUID tournamentLogoAssetId,
            String directorLabel,
            String directorDesignation,
            String refereeLabel,
            String refereeDesignation,
            String layoutConfigJson,
            String status
    ) {}

    public record CertificateDto(
            UUID id,
            UUID categoryId,
            UUID registrationId,
            UUID templateId,
            String certificateType,
            String verificationCode,
            String recipientName,
            String awardTitle,
            String categoryName,
            UUID playerPhotoAssetId,
            String status,
            String revokedReason,
            Instant issuedAt,
            Instant revokedAt
    ) {}

    public record CertificatesWorkspaceDto(
            UUID tournamentId,
            String tournamentName,
            String organizationName,
            String tournamentDateText,
            String venueText,
            UUID defaultOrgLogoAssetId,
            List<CertificatePresetDto> presets,
            List<TemplateDto> templates,
            List<EligibleRecipientDto> eligibleRecipients,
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
            String presetKey,
            String orientation,
            String backgroundStyle,
            String fontFamily,
            String fontSizeScale,
            String textAlignment,
            String titleText,
            String subtitleText,
            String primaryColor,
            String accentColor,
            Boolean showQr,
            Boolean includePlayerPhoto,
            UUID orgLogoAssetId,
            UUID tournamentLogoAssetId,
            String directorLabel,
            String directorDesignation,
            String refereeLabel,
            String refereeDesignation,
            String layoutConfigJson
    ) {}

    public record BulkIssueRequest(
            UUID templateId,
            String scope,
            UUID categoryId,
            String certificateType,
            List<UUID> registrationIds,
            Map<UUID, UUID> playerPhotoOverrides
    ) {
        public BulkIssueRequest(UUID templateId, String scope, UUID categoryId) {
            this(templateId, scope, categoryId, null, null, null);
        }
    }

    public List<CertificatePresetDto> listPresets() {
        return List.of(
                // Winner Presets
                new CertificatePresetDto("WINNER", "PREMIUM_GOLD", "Premium Gold",
                        "Championship gold double border with royal navy crest",
                        "Certificate of Championship",
                        "Awarded to {{PLAYER_NAME}} for winning {{ACHIEVEMENT}} in {{CATEGORY_NAME}} at {{TOURNAMENT_NAME}}",
                        "#14243A", "#D97706", "ROYAL_BORDER", "TIMES"),
                new CertificatePresetDto("WINNER", "CHAMPIONSHIP", "Championship",
                        "Grand stadium navy & royal blue podium award",
                        "Grand Champion Award",
                        "Proudly presented to {{PLAYER_NAME}} · {{ACHIEVEMENT}} ({{CATEGORY_NAME}})",
                        "#1E3A8A", "#F59E0B", "GRADIENT_HEADER", "HELVETICA"),
                new CertificatePresetDto("WINNER", "MODERN_SPORTS", "Modern Sports",
                        "Dynamic sports-tech framing with teal & gold highlights",
                        "Winner Recognition",
                        "{{PLAYER_NAME}} emerged victorious as {{ACHIEVEMENT}} in {{CATEGORY_NAME}}",
                        "#14243A", "#14B8A6", "SPORTS_RIBBON", "HELVETICA"),
                new CertificatePresetDto("WINNER", "MINIMAL_PRO", "Minimal Professional",
                        "Editorial typography and crisp gold hairline border",
                        "Certificate of Victory",
                        "Honoring {{PLAYER_NAME}} for {{ACHIEVEMENT}} · {{TOURNAMENT_NAME}}",
                        "#172033", "#B45309", "MINIMAL_EDITORIAL", "TIMES"),

                // Runner-Up Presets
                new CertificatePresetDto("RUNNER_UP", "SILVER_ACHIEVEMENT", "Silver Achievement",
                        "Distinguished silver frame celebrating Finalist excellence",
                        "Runner-Up Achievement",
                        "Awarded to {{PLAYER_NAME}} for securing {{ACHIEVEMENT}} in {{CATEGORY_NAME}} at {{TOURNAMENT_NAME}}",
                        "#1E293B", "#64748B", "ROYAL_BORDER", "TIMES"),
                new CertificatePresetDto("RUNNER_UP", "MODERN_SPORTS_SILVER", "Modern Sports",
                        "Athletic slate-blue layout with silver medal highlight",
                        "Finalist Distinction",
                        "Recognizing {{PLAYER_NAME}} for outstanding performance as {{ACHIEVEMENT}} ({{CATEGORY_NAME}})",
                        "#2563EB", "#475569", "GRADIENT_HEADER", "HELVETICA"),
                new CertificatePresetDto("RUNNER_UP", "ELEGANT_PRO", "Elegant Professional",
                        "Balanced editorial silver & navy double frame",
                        "Certificate of Runner-Up Merit",
                        "Presented to {{PLAYER_NAME}} · {{ACHIEVEMENT}} · {{ORGANIZATION_NAME}}",
                        "#14243A", "#94A3B8", "MINIMAL_EDITORIAL", "TIMES"),

                // Participation Presets
                new CertificatePresetDto("PARTICIPATION", "CLASSIC_PARTICIPATION", "Classic Participation",
                        "Clean commemorative side-stripe certificate for all athletes",
                        "Certificate of Participation",
                        "Presented to {{PLAYER_NAME}} for active participation in {{CATEGORY_NAME}} at {{TOURNAMENT_NAME}}",
                        "#14243A", "#14B8A6", "SPORTS_RIBBON", "HELVETICA"),
                new CertificatePresetDto("PARTICIPATION", "MODERN_MINIMAL", "Modern Minimal",
                        "Minimal clean layout ideal for corporate & school events",
                        "Official Event Certificate",
                        "Thank you {{PLAYER_NAME}} for competing in {{TOURNAMENT_NAME}} ({{TOURNAMENT_DATE}})",
                        "#2563EB", "#14B8A6", "MINIMAL_EDITORIAL", "HELVETICA"),
                new CertificatePresetDto("PARTICIPATION", "SPORTS_EVENT", "Sports Event",
                        "Badminton-themed participation badge for clubs & academies",
                        "Shuttle Spirit Certificate",
                        "Awarded to {{PLAYER_NAME}} in recognition of sportsmanship at {{TOURNAMENT_NAME}}",
                        "#0F766E", "#2563EB", "SPORTS_RIBBON", "HELVETICA")
        );
    }

    @Transactional(readOnly = true)
    public CertificatesWorkspaceDto getWorkspace(UUID orgId, UUID tournamentId) {
        TournamentMeta meta = requireTournamentMeta(orgId, tournamentId);
        List<TemplateDto> templates = templateRepo.findByTournamentIdAndOrganizationIdOrderByNameAsc(tournamentId, orgId)
                .stream().map(this::toTemplateDto).toList();
        List<CertificateDto> certs = certRepo.findByTournamentIdAndOrganizationIdOrderByIssuedAtDesc(tournamentId, orgId)
                .stream().map(this::toCertDto).toList();
        int revoked = (int) certs.stream().filter(c -> "REVOKED".equals(c.status())).count();
        List<EligibleRecipientDto> eligible = loadEligibleRecipients(orgId, tournamentId, certs);
        return new CertificatesWorkspaceDto(
                tournamentId,
                meta.tournamentName(),
                meta.organizationName(),
                meta.tournamentDateText(),
                meta.venueText(),
                meta.defaultOrgLogoAssetId(),
                listPresets(),
                templates,
                eligible,
                certs,
                certs.size(),
                revoked
        );
    }

    @Transactional
    public PublicFileAssetHelper.UploadedAssetDto uploadAsset(
            UUID orgId, UUID tournamentId, UUID actorUserId, String kind,
            String filename, String mimeType, byte[] bytes
    ) {
        requireTournamentMeta(orgId, tournamentId);
        String normKind = kind != null ? kind.trim().toUpperCase(Locale.ROOT) : "CERT_ASSET";
        var uploaded = assetHelper.storeUpload(orgId, "CERT_" + normKind, tournamentId, filename, mimeType, bytes, 5);
        auditService.record(orgId, actorUserId, "CERTIFICATE_ASSET_UPLOADED", "Tournament", tournamentId.toString(),
                "{\"kind\":\"" + normKind + "\",\"assetId\":\"" + uploaded.assetId() + "\"}");
        return uploaded;
    }

    @Transactional(readOnly = true)
    public PublicFileAssetHelper.LoadedFileDto loadAsset(UUID orgId, UUID assetId) {
        return assetHelper.loadOwnedAsset(orgId, assetId);
    }

    @Transactional
    public TemplateDto saveTemplate(UUID orgId, UUID tournamentId, UUID actorUserId, SaveTemplateRequest req) {
        requireTournamentMeta(orgId, tournamentId);
        if (req == null || req.name() == null || req.name().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Template name is required.");
        }
        String cType = req.templateType() != null && !req.templateType().isBlank()
                ? req.templateType().trim().toUpperCase(Locale.ROOT) : "WINNER";

        CertificateTemplateEntity tpl = (req.id() != null)
                ? templateRepo.findByIdAndOrganizationId(req.id(), orgId)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Template not found."))
                : templateRepo.findByTournamentIdAndOrganizationIdOrderByNameAsc(tournamentId, orgId).stream()
                        .filter(existing -> cType.equalsIgnoreCase(existing.getTemplateType())
                                && req.name().trim().equalsIgnoreCase(existing.getName()))
                        .findFirst()
                        .orElseGet(CertificateTemplateEntity::new);

        tpl.setOrganizationId(orgId);
        tpl.setTournamentId(tournamentId);
        tpl.setName(req.name().trim());
        tpl.setTemplateType(cType);
        if (req.presetKey() != null && !req.presetKey().isBlank()) tpl.setPresetKey(req.presetKey().trim().toUpperCase(Locale.ROOT));
        if (req.orientation() != null && !req.orientation().isBlank()) tpl.setOrientation(req.orientation().trim().toUpperCase(Locale.ROOT));
        if (req.backgroundStyle() != null && !req.backgroundStyle().isBlank()) tpl.setBackgroundStyle(req.backgroundStyle().trim().toUpperCase(Locale.ROOT));
        if (req.fontFamily() != null && !req.fontFamily().isBlank()) tpl.setFontFamily(req.fontFamily().trim().toUpperCase(Locale.ROOT));
        if (req.fontSizeScale() != null && !req.fontSizeScale().isBlank()) tpl.setFontSizeScale(req.fontSizeScale().trim().toUpperCase(Locale.ROOT));
        if (req.textAlignment() != null && !req.textAlignment().isBlank()) tpl.setTextAlignment(req.textAlignment().trim().toUpperCase(Locale.ROOT));
        if (req.titleText() != null && !req.titleText().isBlank()) tpl.setTitleText(req.titleText().trim());
        if (req.subtitleText() != null && !req.subtitleText().isBlank()) tpl.setSubtitleText(req.subtitleText().trim());
        if (req.primaryColor() != null && !req.primaryColor().isBlank()) tpl.setPrimaryColor(req.primaryColor().trim());
        if (req.accentColor() != null && !req.accentColor().isBlank()) tpl.setAccentColor(req.accentColor().trim());
        if (req.showQr() != null) tpl.setShowQr(req.showQr());
        if (req.includePlayerPhoto() != null) tpl.setIncludePlayerPhoto(req.includePlayerPhoto());
        if (req.orgLogoAssetId() != null && assetHelper.assetExistsForOrg(orgId, req.orgLogoAssetId())) {
            tpl.setOrgLogoAssetId(req.orgLogoAssetId());
        }
        if (req.tournamentLogoAssetId() != null && assetHelper.assetExistsForOrg(orgId, req.tournamentLogoAssetId())) {
            tpl.setTournamentLogoAssetId(req.tournamentLogoAssetId());
        }
        if (req.directorLabel() != null && !req.directorLabel().isBlank()) tpl.setDirectorLabel(req.directorLabel().trim());
        if (req.directorDesignation() != null && !req.directorDesignation().isBlank()) tpl.setDirectorDesignation(req.directorDesignation().trim());
        if (req.refereeLabel() != null && !req.refereeLabel().isBlank()) tpl.setRefereeLabel(req.refereeLabel().trim());
        if (req.refereeDesignation() != null && !req.refereeDesignation().isBlank()) tpl.setRefereeDesignation(req.refereeDesignation().trim());
        if (req.layoutConfigJson() != null) tpl.setLayoutConfigJson(req.layoutConfigJson());

        CertificateTemplateEntity saved = templateRepo.saveAndFlush(tpl);
        auditService.record(orgId, actorUserId, "CERTIFICATE_TEMPLATE_SAVED", "CertificateTemplate", saved.getId().toString(), "{}");
        return toTemplateDto(saved);
    }

    @Transactional
    public CertificatesWorkspaceDto bulkIssue(UUID orgId, UUID tournamentId, UUID actorUserId, BulkIssueRequest req) {
        requireTournamentMeta(orgId, tournamentId);
        List<CertificateTemplateEntity> allTpls = templateRepo.findByTournamentIdAndOrganizationIdOrderByNameAsc(tournamentId, orgId);
        CertificateTemplateEntity requestedTpl = (req != null && req.templateId() != null)
                ? templateRepo.findByIdAndOrganizationId(req.templateId(), orgId)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Template not found."))
                : null;

        ResultsService.TournamentResultsDto res = resultsService.getTournamentResults(orgId, tournamentId);
        String scope = req != null && req.scope() != null ? req.scope().trim().toUpperCase(Locale.ROOT) : "PODIUM";
        Map<UUID, UUID> existingPhotos = loadPlayerPhotoAssetsByRegistration(tournamentId);
        Map<UUID, UUID> overrides = req != null && req.playerPhotoOverrides() != null ? req.playerPhotoOverrides() : Map.of();

        if ("SELECTED".equals(scope) && req != null && req.registrationIds() != null && !req.registrationIds().isEmpty()) {
            String forcedType = req.certificateType() != null && !req.certificateType().isBlank()
                    ? req.certificateType().trim().toUpperCase(Locale.ROOT) : null;
            List<EligibleRecipientDto> pool = loadEligibleRecipients(orgId, tournamentId, List.of());
            for (UUID regId : req.registrationIds()) {
                EligibleRecipientDto rec = pool.stream().filter(r -> r.registrationId().equals(regId)).findFirst().orElse(null);
                if (rec == null) continue;
                String certType = forcedType != null ? forcedType : rec.suggestedType();
                String award = switch (certType) {
                    case "WINNER" -> rec.rankPosition() == 1 ? rec.awardLabel() : "Champion";
                    case "RUNNER_UP" -> rec.rankPosition() == 2 ? rec.awardLabel() : "Runner-Up";
                    default -> "Participant";
                };
                CertificateTemplateEntity tpl = resolveTemplateForType(orgId, tournamentId, certType, requestedTpl, allTpls);
                UUID photoId = resolvePhotoAsset(orgId, regId, overrides, existingPhotos);
                saveIfAbsent(orgId, tournamentId, rec.categoryId(), regId, tpl.getId(), certType,
                        rec.participantName(), award, rec.categoryName(), photoId, actorUserId);
            }
        } else {
            for (ResultsService.CategoryResultsDto cat : res.categories()) {
                if (req != null && req.categoryId() != null && !req.categoryId().equals(cat.categoryId())) continue;
                for (ResultsService.StandingDto st : cat.standings()) {
                    if ("PODIUM".equals(scope) && st.rankPosition() > 3) continue;
                    String certType = "PARTICIPANTS".equals(scope)
                            ? "PARTICIPATION"
                            : (st.rankPosition() == 1 ? "WINNER" : "RUNNER_UP");
                    String award = "PODIUM".equals(scope) ? st.awardLabel() : "Participant";
                    CertificateTemplateEntity tpl = resolveTemplateForType(orgId, tournamentId, certType, requestedTpl, allTpls);
                    UUID photoId = resolvePhotoAsset(orgId, st.registrationId(), overrides, existingPhotos);
                    saveIfAbsent(orgId, tournamentId, cat.categoryId(), st.registrationId(), tpl.getId(), certType,
                            st.participantName(), award, cat.categoryName(), photoId, actorUserId);
                }
            }
            if ("PARTICIPANTS".equals(scope)) {
                // Also include approved participants even if standings are not populated yet
                List<EligibleRecipientDto> pool = loadEligibleRecipients(orgId, tournamentId, List.of());
                for (EligibleRecipientDto rec : pool) {
                    if (req != null && req.categoryId() != null && !req.categoryId().equals(rec.categoryId())) continue;
                    CertificateTemplateEntity tpl = resolveTemplateForType(orgId, tournamentId, "PARTICIPATION", requestedTpl, allTpls);
                    UUID photoId = resolvePhotoAsset(orgId, rec.registrationId(), overrides, existingPhotos);
                    saveIfAbsent(orgId, tournamentId, rec.categoryId(), rec.registrationId(), tpl.getId(), "PARTICIPATION",
                            rec.participantName(), "Participant", rec.categoryName(), photoId, actorUserId);
                }
            }
        }

        auditService.record(orgId, actorUserId, "CERTIFICATES_ISSUED", "Tournament", tournamentId.toString(),
                "{\"scope\":\"" + scope + "\"}");
        return getWorkspace(orgId, tournamentId);
    }

    @Transactional
    public CertificatesWorkspaceDto regenerate(UUID orgId, UUID tournamentId, UUID certId, UUID templateId, UUID playerPhotoAssetId, UUID actorUserId) {
        requireTournamentMeta(orgId, tournamentId);
        CertificateEntity cert = certRepo.findByIdAndOrganizationId(certId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Certificate not found."));
        if (templateId != null) {
            templateRepo.findByIdAndOrganizationId(templateId, orgId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Template not found."));
            cert.setTemplateId(templateId);
        }
        if (playerPhotoAssetId != null && assetHelper.assetExistsForOrg(orgId, playerPhotoAssetId)) {
            cert.setPlayerPhotoAssetId(playerPhotoAssetId);
        }
        if (cert.getRegistrationId() != null) {
            List<EligibleRecipientDto> pool = loadEligibleRecipients(orgId, tournamentId, List.of());
            pool.stream().filter(r -> r.registrationId().equals(cert.getRegistrationId())).findFirst().ifPresent(rec -> {
                cert.setRecipientName(rec.participantName());
                if (rec.categoryName() != null) cert.setCategoryName(rec.categoryName());
            });
        }
        certRepo.saveAndFlush(cert);
        auditService.record(orgId, actorUserId, "CERTIFICATE_REGENERATED", "Certificate", certId.toString(), "{}");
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
        TournamentMeta meta = requireTournamentMeta(orgId, tournamentId);
        CertificateEntity cert = certRepo.findByIdAndOrganizationId(certId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Certificate not found."));
        return buildPdfBytes(orgId, meta, cert);
    }

    @Transactional(readOnly = true)
    public byte[] renderBulkZip(UUID orgId, UUID tournamentId) {
        TournamentMeta meta = requireTournamentMeta(orgId, tournamentId);
        List<CertificateEntity> issued = certRepo.findByTournamentIdAndOrganizationIdOrderByIssuedAtDesc(tournamentId, orgId)
                .stream().filter(c -> "ISSUED".equals(c.getStatus())).toList();
        if (issued.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No issued certificates available to download.");
        }
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream(); ZipOutputStream zos = new ZipOutputStream(baos)) {
            for (CertificateEntity cert : issued) {
                byte[] pdf = buildPdfBytes(orgId, meta, cert);
                String safeName = cert.getRecipientName().replaceAll("[^A-Za-z0-9._-]+", "_");
                String entryName = cert.getVerificationCode() + "-" + safeName + ".pdf";
                zos.putNextEntry(new ZipEntry(entryName));
                zos.write(pdf);
                zos.closeEntry();
            }
            zos.finish();
            return baos.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to package certificate ZIP.", ex);
        }
    }

    private byte[] buildPdfBytes(UUID orgId, TournamentMeta meta, CertificateEntity cert) {
        CertificateTemplateEntity tpl = cert.getTemplateId() != null
                ? templateRepo.findByIdAndOrganizationId(cert.getTemplateId(), orgId).orElse(null) : null;

        String cType = cert.getCertificateType() != null ? cert.getCertificateType()
                : (tpl != null ? tpl.getTemplateType() : "WINNER");
        CertificatePresetDto defaultPreset = listPresets().stream()
                .filter(p -> p.templateType().equalsIgnoreCase(cType))
                .findFirst().orElse(listPresets().get(0));

        String title = tpl != null ? tpl.getTitleText() : defaultPreset.titleText();
        String sub = tpl != null ? tpl.getSubtitleText() : defaultPreset.subtitleText();
        String pri = tpl != null ? tpl.getPrimaryColor() : defaultPreset.primaryColor();
        String acc = tpl != null ? tpl.getAccentColor() : defaultPreset.accentColor();
        String orient = tpl != null ? tpl.getOrientation() : "LANDSCAPE";
        String bgStyle = tpl != null ? tpl.getBackgroundStyle() : defaultPreset.backgroundStyle();
        String font = tpl != null ? tpl.getFontFamily() : defaultPreset.fontFamily();
        String scale = tpl != null ? tpl.getFontSizeScale() : "MEDIUM";
        String align = tpl != null ? tpl.getTextAlignment() : "CENTER";
        String dir = tpl != null ? tpl.getDirectorLabel() : "Tournament Director";
        String dirDesig = tpl != null ? tpl.getDirectorDesignation() : "Organizer Signatory";
        String ref = tpl != null ? tpl.getRefereeLabel() : "Chief Referee";
        String refDesig = tpl != null ? tpl.getRefereeDesignation() : "Technical Official";
        boolean qr = tpl == null || tpl.isShowQr();
        boolean includePhoto = tpl == null || tpl.isIncludePlayerPhoto();

        UUID orgLogoId = tpl != null && tpl.getOrgLogoAssetId() != null ? tpl.getOrgLogoAssetId() : meta.defaultOrgLogoAssetId();
        UUID tourneyLogoId = tpl != null ? tpl.getTournamentLogoAssetId() : null;
        byte[] orgLogo = loadAssetBytesSafe(orgId, orgLogoId);
        byte[] tourneyLogo = loadAssetBytesSafe(orgId, tourneyLogoId);
        byte[] playerPhoto = includePhoto ? loadAssetBytesSafe(orgId, cert.getPlayerPhotoAssetId()) : null;

        String issueDate = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH)
                .withZone(ZoneOffset.UTC)
                .format(cert.getIssuedAt() != null ? cert.getIssuedAt() : Instant.now());

        return CertificatePdfGenerator.generatePdf(new CertificatePdfGenerator.CertificatePdfSpec(
                cType,
                tpl != null ? tpl.getPresetKey() : defaultPreset.presetKey(),
                orient,
                bgStyle,
                font,
                scale,
                align,
                title,
                sub,
                meta.tournamentName(),
                meta.organizationName(),
                cert.getRecipientName(),
                cert.getAwardTitle(),
                cert.getCategoryName(),
                meta.tournamentDateText(),
                meta.venueText(),
                issueDate,
                cert.getVerificationCode(),
                "/verify/" + cert.getVerificationCode(),
                pri,
                acc,
                dir,
                dirDesig,
                ref,
                refDesig,
                qr,
                includePhoto,
                orgLogo,
                tourneyLogo,
                playerPhoto
        ));
    }

    private byte[] loadAssetBytesSafe(UUID orgId, UUID assetId) {
        if (assetId == null) return null;
        try {
            return assetHelper.loadOwnedAsset(orgId, assetId).bytes();
        } catch (Exception ex) {
            return null;
        }
    }

    private UUID resolvePhotoAsset(UUID orgId, UUID regId, Map<UUID, UUID> overrides, Map<UUID, UUID> existingPhotos) {
        UUID candidate = overrides.getOrDefault(regId, existingPhotos.get(regId));
        if (candidate != null && assetHelper.assetExistsForOrg(orgId, candidate)) {
            return candidate;
        }
        return null;
    }

    private void saveIfAbsent(
            UUID orgId, UUID tournamentId, UUID categoryId, UUID regId, UUID templateId, String certType,
            String recipientName, String awardTitle, String categoryName, UUID photoAssetId, UUID actorUserId
    ) {
        if (!certRepo.existsByTournamentIdAndRegistrationIdAndAwardTitle(tournamentId, regId, awardTitle)) {
            CertificateEntity cert = new CertificateEntity();
            cert.setOrganizationId(orgId);
            cert.setTournamentId(tournamentId);
            cert.setCategoryId(categoryId);
            cert.setRegistrationId(regId);
            cert.setTemplateId(templateId);
            cert.setCertificateType(certType);
            cert.setVerificationCode("MA-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
            cert.setRecipientName(recipientName);
            cert.setAwardTitle(awardTitle);
            cert.setCategoryName(categoryName);
            cert.setPlayerPhotoAssetId(photoAssetId);
            cert.setStatus("ISSUED");
            cert.setIssuedByUserId(actorUserId);
            certRepo.saveAndFlush(cert);
        }
    }

    private CertificateTemplateEntity resolveTemplateForType(
            UUID orgId, UUID tournamentId, String certType,
            CertificateTemplateEntity requested, List<CertificateTemplateEntity> existing
    ) {
        if (requested != null && requested.getTemplateType().equalsIgnoreCase(certType)) {
            return requested;
        }
        return existing.stream()
                .filter(t -> certType.equalsIgnoreCase(t.getTemplateType()))
                .findFirst()
                .orElseGet(() -> {
                    if (requested != null) return requested;
                    CertificatePresetDto preset = listPresets().stream()
                            .filter(p -> p.templateType().equalsIgnoreCase(certType))
                            .findFirst().orElse(listPresets().get(0));
                    CertificateTemplateEntity def = new CertificateTemplateEntity();
                    def.setOrganizationId(orgId);
                    def.setTournamentId(tournamentId);
                    def.setName(preset.name() + " Template");
                    def.setTemplateType(certType);
                    def.setPresetKey(preset.presetKey());
                    def.setTitleText(preset.titleText());
                    def.setSubtitleText(preset.subtitleText());
                    def.setPrimaryColor(preset.primaryColor());
                    def.setAccentColor(preset.accentColor());
                    def.setBackgroundStyle(preset.backgroundStyle());
                    def.setFontFamily(preset.fontFamily());
                    return templateRepo.saveAndFlush(def);
                });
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

    private List<EligibleRecipientDto> loadEligibleRecipients(UUID orgId, UUID tournamentId, List<CertificateDto> existingCerts) {
        Map<UUID, UUID> photoMap = loadPlayerPhotoAssetsByRegistration(tournamentId);
        Map<UUID, ResultsService.StandingDto> standingsByReg = new HashMap<>();
        ResultsService.TournamentResultsDto res = resultsService.getTournamentResults(orgId, tournamentId);
        for (var cat : res.categories()) {
            for (var st : cat.standings()) {
                standingsByReg.put(st.registrationId(), st);
            }
        }

        List<Map<String, Object>> regRows = jdbcTemplate.queryForList("""
                SELECT r.id AS reg_id, r.category_id, c.name AS cat_name,
                       STRING_AGG(p.full_name, ' / ' ORDER BY rp.created_at ASC, p.full_name ASC) AS participant_name
                FROM registrations r
                JOIN tournament_categories c ON c.id = r.category_id
                JOIN registration_participants rp ON rp.registration_id = r.id
                JOIN players p ON p.id = rp.player_id
                WHERE r.tournament_id = ? AND r.organization_id = ? AND r.status = 'APPROVED'
                GROUP BY r.id, r.category_id, c.name, c.sort_order
                ORDER BY c.sort_order ASC, participant_name ASC
                """, tournamentId, orgId);

        List<EligibleRecipientDto> list = new ArrayList<>();
        for (Map<String, Object> r : regRows) {
            UUID regId = (UUID) r.get("reg_id");
            UUID catId = (UUID) r.get("category_id");
            String catName = (String) r.get("cat_name");
            String name = (String) r.get("participant_name");
            var st = standingsByReg.get(regId);
            int rank = st != null ? st.rankPosition() : 99;
            String award = st != null ? st.awardLabel() : "Participant";
            String suggested = rank == 1 ? "WINNER" : (rank == 2 || rank == 3) ? "RUNNER_UP" : "PARTICIPATION";
            boolean alreadyIssued = existingCerts.stream()
                    .anyMatch(c -> regId.equals(c.registrationId()) && "ISSUED".equals(c.status()));
            list.add(new EligibleRecipientDto(
                    regId, catId, catName, name, rank, award, suggested, photoMap.get(regId), alreadyIssued
            ));
        }
        return list;
    }

    private Map<UUID, UUID> loadPlayerPhotoAssetsByRegistration(UUID tournamentId) {
        Map<UUID, UUID> map = new HashMap<>();
        jdbcTemplate.query("""
                SELECT v.registration_id, v.file_asset_id
                FROM registration_custom_values v
                WHERE v.tournament_id = ? AND v.file_asset_id IS NOT NULL
                  AND (LOWER(v.field_key) LIKE '%photo%' OR LOWER(v.field_label) LIKE '%photo%')
                ORDER BY v.created_at DESC
                """, rs -> {
            UUID regId = rs.getObject("registration_id", UUID.class);
            UUID assetId = rs.getObject("file_asset_id", UUID.class);
            map.putIfAbsent(regId, assetId);
        }, tournamentId);
        return map;
    }

    private record TournamentMeta(
            String tournamentName,
            String organizationName,
            String tournamentDateText,
            String venueText,
            UUID defaultOrgLogoAssetId
    ) {}

    private TournamentMeta requireTournamentMeta(UUID orgId, UUID tournamentId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT t.name AS t_name, o.name AS o_name, o.logo_asset_id,
                       t.venue_name, t.city, t.start_date, t.end_date
                FROM tournaments t
                JOIN organizations o ON o.id = t.organization_id
                WHERE t.id = ? AND t.organization_id = ?
                """, tournamentId, orgId);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found.");
        Map<String, Object> r = rows.get(0);
        String venue = r.get("venue_name") != null ? String.valueOf(r.get("venue_name")) : "";
        String city = r.get("city") != null ? String.valueOf(r.get("city")) : "";
        if (!city.isBlank()) venue = venue.isBlank() ? city : venue + ", " + city;

        LocalDate sd = r.get("start_date") != null ? LocalDate.parse(r.get("start_date").toString()) : null;
        LocalDate ed = r.get("end_date") != null ? LocalDate.parse(r.get("end_date").toString()) : null;
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);
        String dateText = sd != null
                ? (ed != null && !ed.equals(sd) ? sd.format(fmt) + " - " + ed.format(fmt) : sd.format(fmt))
                : "";
        return new TournamentMeta(
                (String) r.get("t_name"),
                (String) r.get("o_name"),
                dateText,
                venue,
                (UUID) r.get("logo_asset_id")
        );
    }

    private TemplateDto toTemplateDto(CertificateTemplateEntity t) {
        return new TemplateDto(
                t.getId(), t.getName(), t.getTemplateType(), t.getPresetKey(),
                t.getOrientation(), t.getBackgroundStyle(), t.getFontFamily(),
                t.getFontSizeScale(), t.getTextAlignment(),
                t.getTitleText(), t.getSubtitleText(), t.getPrimaryColor(), t.getAccentColor(),
                t.isShowQr(), t.isIncludePlayerPhoto(), t.getOrgLogoAssetId(), t.getTournamentLogoAssetId(),
                t.getDirectorLabel(), t.getDirectorDesignation(), t.getRefereeLabel(), t.getRefereeDesignation(),
                t.getLayoutConfigJson(), t.getStatus()
        );
    }

    private CertificateDto toCertDto(CertificateEntity c) {
        return new CertificateDto(
                c.getId(), c.getCategoryId(), c.getRegistrationId(), c.getTemplateId(),
                c.getCertificateType(), c.getVerificationCode(), c.getRecipientName(),
                c.getAwardTitle(), c.getCategoryName(), c.getPlayerPhotoAssetId(),
                c.getStatus(), c.getRevokedReason(), c.getIssuedAt(), c.getRevokedAt()
        );
    }
}
