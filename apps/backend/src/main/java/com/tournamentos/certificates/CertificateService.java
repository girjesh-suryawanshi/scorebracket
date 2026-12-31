package com.tournamentos.certificates;

import com.fasterxml.jackson.databind.ObjectMapper;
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
    private final ObjectMapper objectMapper;

    public CertificateService(
            CertificateTemplateRepository templateRepo,
            CertificateRepository certRepo,
            ResultsService resultsService,
            AuditService auditService,
            PublicFileAssetHelper assetHelper,
            JdbcTemplate jdbcTemplate,
            ObjectMapper objectMapper
    ) {
        this.templateRepo = templateRepo;
        this.certRepo = certRepo;
        this.resultsService = resultsService;
        this.auditService = auditService;
        this.assetHelper = assetHelper;
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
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
            UUID tournamentId,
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
            UUID signature1AssetId,
            UUID signature2AssetId,
            UUID backgroundImageAssetId,
            double backgroundOpacity,
            boolean orgReusable,
            String directorLabel,
            String directorDesignation,
            String refereeLabel,
            String refereeDesignation,
            String layoutConfigJson,
            String status
    ) {}

    public record RecipientContactDto(
            String fullName,
            String phone,
            String whatsappDigits
    ) {}

    public record ShareCertificateRequest(
            String action,
            String channel,
            String phone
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
            Instant revokedAt,
            String recipientPhone,
            String whatsappDigits,
            List<RecipientContactDto> recipientContacts,
            String shareStatus,
            String lastShareChannel,
            Instant sharedAt,
            Instant shareOpenedAt,
            int shareCount,
            String lastSharedPhone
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
            List<TemplateDto> reusableTemplates,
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
            UUID signature1AssetId,
            UUID signature2AssetId,
            UUID backgroundImageAssetId,
            Double backgroundOpacity,
            Boolean orgReusable,
            Boolean clearOrgLogo,
            Boolean clearTournamentLogo,
            Boolean clearSignature1,
            Boolean clearSignature2,
            Boolean clearBackgroundImage,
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
        List<TemplateDto> reusableTemplates = templateRepo.findByOrganizationIdAndOrgReusableTrueOrderByUpdatedAtDesc(orgId)
                .stream().map(this::toTemplateDto).toList();
        Map<UUID, List<RecipientContactDto>> contactsByReg = loadContactsByRegistration(orgId, tournamentId);
        List<CertificateDto> certs = certRepo.findByTournamentIdAndOrganizationIdOrderByIssuedAtDescIdAsc(tournamentId, orgId)
                .stream()
                .map(c -> toCertDto(c, contactsByReg.getOrDefault(c.getRegistrationId(), List.of())))
                .toList();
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
                reusableTemplates,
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
        if (Boolean.TRUE.equals(req.clearOrgLogo())) {
            tpl.setOrgLogoAssetId(null);
        } else if (req.orgLogoAssetId() != null && assetHelper.assetExistsForOrg(orgId, req.orgLogoAssetId())) {
            tpl.setOrgLogoAssetId(req.orgLogoAssetId());
        }
        if (Boolean.TRUE.equals(req.clearTournamentLogo())) {
            tpl.setTournamentLogoAssetId(null);
        } else if (req.tournamentLogoAssetId() != null && assetHelper.assetExistsForOrg(orgId, req.tournamentLogoAssetId())) {
            tpl.setTournamentLogoAssetId(req.tournamentLogoAssetId());
        }
        if (Boolean.TRUE.equals(req.clearSignature1())) {
            tpl.setSignature1AssetId(null);
        } else if (req.signature1AssetId() != null && assetHelper.assetExistsForOrg(orgId, req.signature1AssetId())) {
            tpl.setSignature1AssetId(req.signature1AssetId());
        }
        if (Boolean.TRUE.equals(req.clearSignature2())) {
            tpl.setSignature2AssetId(null);
        } else if (req.signature2AssetId() != null && assetHelper.assetExistsForOrg(orgId, req.signature2AssetId())) {
            tpl.setSignature2AssetId(req.signature2AssetId());
        }
        if (Boolean.TRUE.equals(req.clearBackgroundImage())) {
            tpl.setBackgroundImageAssetId(null);
        } else if (req.backgroundImageAssetId() != null && assetHelper.assetExistsForOrg(orgId, req.backgroundImageAssetId())) {
            tpl.setBackgroundImageAssetId(req.backgroundImageAssetId());
        }
        if (req.backgroundOpacity() != null) {
            tpl.setBackgroundOpacity(Math.max(0.05, Math.min(1.0, req.backgroundOpacity())));
        }
        if (req.orgReusable() != null) {
            tpl.setOrgReusable(req.orgReusable());
        }
        if (req.directorLabel() != null && !req.directorLabel().isBlank()) tpl.setDirectorLabel(req.directorLabel().trim());
        if (req.directorDesignation() != null && !req.directorDesignation().isBlank()) tpl.setDirectorDesignation(req.directorDesignation().trim());
        if (req.refereeLabel() != null && !req.refereeLabel().isBlank()) tpl.setRefereeLabel(req.refereeLabel().trim());
        if (req.refereeDesignation() != null && !req.refereeDesignation().isBlank()) tpl.setRefereeDesignation(req.refereeDesignation().trim());
        if (req.layoutConfigJson() != null) tpl.setLayoutConfigJson(req.layoutConfigJson());
        tpl.setUpdatedAt(Instant.now());

        CertificateTemplateEntity saved = templateRepo.saveAndFlush(tpl);
        auditService.record(orgId, actorUserId, "CERTIFICATE_TEMPLATE_SAVED", "CertificateTemplate", saved.getId().toString(), "{}");
        return toTemplateDto(saved);
    }

    @Transactional
    public TemplateDto cloneTemplateToTournament(UUID orgId, UUID tournamentId, UUID actorUserId, UUID sourceTemplateId) {
        requireTournamentMeta(orgId, tournamentId);
        CertificateTemplateEntity src = templateRepo.findByIdAndOrganizationId(sourceTemplateId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Reusable template not found."));
        CertificateTemplateEntity copy = new CertificateTemplateEntity();
        copy.setOrganizationId(orgId);
        copy.setTournamentId(tournamentId);
        copy.setName(src.getName());
        copy.setTemplateType(src.getTemplateType());
        copy.setPresetKey(src.getPresetKey());
        copy.setOrientation(src.getOrientation());
        copy.setBackgroundStyle(src.getBackgroundStyle());
        copy.setFontFamily(src.getFontFamily());
        copy.setFontSizeScale(src.getFontSizeScale());
        copy.setTextAlignment(src.getTextAlignment());
        copy.setTitleText(src.getTitleText());
        copy.setSubtitleText(src.getSubtitleText());
        copy.setPrimaryColor(src.getPrimaryColor());
        copy.setAccentColor(src.getAccentColor());
        copy.setShowQr(src.isShowQr());
        copy.setIncludePlayerPhoto(src.isIncludePlayerPhoto());
        copy.setOrgLogoAssetId(src.getOrgLogoAssetId());
        copy.setTournamentLogoAssetId(src.getTournamentLogoAssetId());
        copy.setSignature1AssetId(src.getSignature1AssetId());
        copy.setSignature2AssetId(src.getSignature2AssetId());
        copy.setBackgroundImageAssetId(src.getBackgroundImageAssetId());
        copy.setBackgroundOpacity(src.getBackgroundOpacity());
        copy.setOrgReusable(false);
        copy.setDirectorLabel(src.getDirectorLabel());
        copy.setDirectorDesignation(src.getDirectorDesignation());
        copy.setRefereeLabel(src.getRefereeLabel());
        copy.setRefereeDesignation(src.getRefereeDesignation());
        copy.setLayoutConfigJson(src.getLayoutConfigJson());
        copy.setUpdatedAt(Instant.now());
        CertificateTemplateEntity saved = templateRepo.saveAndFlush(copy);
        auditService.record(orgId, actorUserId, "CERTIFICATE_TEMPLATE_APPLIED", "CertificateTemplate", saved.getId().toString(),
                "{\"sourceId\":\"" + sourceTemplateId + "\"}");
        return toTemplateDto(saved);
    }

    @Transactional
    public void deleteTemplate(UUID orgId, UUID tournamentId, UUID templateId, UUID actorUserId) {
        requireTournamentMeta(orgId, tournamentId);
        CertificateTemplateEntity tpl = templateRepo.findByIdAndOrganizationId(templateId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Template not found."));
        jdbcTemplate.update("UPDATE certificates SET template_id = NULL WHERE template_id = ? AND organization_id = ?", templateId, orgId);
        templateRepo.delete(tpl);
        auditService.record(orgId, actorUserId, "CERTIFICATE_TEMPLATE_DELETED", "CertificateTemplate", templateId.toString(), "{}");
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
                saveIfAbsent(orgId, tournamentId, rec.categoryId(), regId, tpl, certType,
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
                    saveIfAbsent(orgId, tournamentId, cat.categoryId(), st.registrationId(), tpl, certType,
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
                    saveIfAbsent(orgId, tournamentId, rec.categoryId(), rec.registrationId(), tpl, "PARTICIPATION",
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
            CertificateTemplateEntity tpl = templateRepo.findByIdAndOrganizationId(templateId, orgId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Template not found."));
            cert.setTemplateId(templateId);
            cert.setRenderedSpecJson(serializeTemplateSnapshot(tpl));
        } else if (cert.getTemplateId() != null) {
            templateRepo.findByIdAndOrganizationId(cert.getTemplateId(), orgId)
                    .ifPresent(tpl -> cert.setRenderedSpecJson(serializeTemplateSnapshot(tpl)));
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
    public byte[] renderPublicPdf(String verificationCode) {
        CertificateEntity cert = certRepo.findByVerificationCodeIgnoreCase(verificationCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Certificate not found."));
        if (!"ISSUED".equalsIgnoreCase(cert.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This certificate has been revoked and cannot be downloaded.");
        }
        TournamentMeta meta = requireTournamentMeta(cert.getOrganizationId(), cert.getTournamentId());
        return buildPdfBytes(cert.getOrganizationId(), meta, cert);
    }

    @Transactional
    public CertificatesWorkspaceDto recordShareEvent(
            UUID orgId, UUID tournamentId, UUID certId, ShareCertificateRequest req, UUID actorUserId
    ) {
        requireTournamentMeta(orgId, tournamentId);
        CertificateEntity cert = certRepo.findByIdAndOrganizationId(certId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Certificate not found."));
        if (!"ISSUED".equalsIgnoreCase(cert.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only issued certificates can be shared.");
        }
        String action = req != null && req.action() != null && !req.action().isBlank()
                ? req.action().trim().toUpperCase(Locale.ROOT) : "OPENED";
        String channel = req != null && req.channel() != null && !req.channel().isBlank()
                ? req.channel().trim().toUpperCase(Locale.ROOT) : "WHATSAPP_LINK";
        String phone = req != null && req.phone() != null && !req.phone().isBlank()
                ? req.phone().trim() : null;
        Instant now = Instant.now();

        switch (action) {
            case "CONFIRMED" -> {
                cert.setShareStatus("SHARED");
                cert.setSharedAt(now);
                if (cert.getShareOpenedAt() == null) {
                    cert.setShareOpenedAt(now);
                }
                cert.setShareCount(cert.getShareCount() + 1);
                cert.setSharedByUserId(actorUserId);
                cert.setLastShareChannel(channel);
                if (phone != null) {
                    cert.setLastSharedPhone(phone);
                }
                auditService.record(orgId, actorUserId, "CERTIFICATE_SHARED", "Certificate", certId.toString(),
                        "{\"code\":\"" + cert.getVerificationCode() + "\",\"channel\":\"" + channel + "\"}");
            }
            case "RESET" -> cert.setShareStatus("NOT_SHARED");
            default -> {
                if (!"SHARED".equalsIgnoreCase(cert.getShareStatus())) {
                    cert.setShareStatus("WHATSAPP_OPENED");
                }
                cert.setShareOpenedAt(now);
                cert.setLastShareChannel(channel);
                if (phone != null) {
                    cert.setLastSharedPhone(phone);
                }
            }
        }
        certRepo.saveAndFlush(cert);
        return getWorkspace(orgId, tournamentId);
    }

    @Transactional(readOnly = true)
    public byte[] renderBulkZip(UUID orgId, UUID tournamentId) {
        TournamentMeta meta = requireTournamentMeta(orgId, tournamentId);
        List<CertificateEntity> issued = certRepo.findByTournamentIdAndOrganizationIdOrderByIssuedAtDescIdAsc(tournamentId, orgId)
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
        TemplateSnapshot snap = deserializeSnapshot(cert.getRenderedSpecJson());
        CertificateTemplateEntity tpl = (snap == null && cert.getTemplateId() != null)
                ? templateRepo.findByIdAndOrganizationId(cert.getTemplateId(), orgId).orElse(null) : null;

        String cType = cert.getCertificateType() != null ? cert.getCertificateType()
                : (snap != null && snap.templateType() != null ? snap.templateType() : (tpl != null ? tpl.getTemplateType() : "WINNER"));
        CertificatePresetDto defaultPreset = listPresets().stream()
                .filter(p -> p.templateType().equalsIgnoreCase(cType))
                .findFirst().orElse(listPresets().get(0));

        String presetKey = snap != null && snap.presetKey() != null ? snap.presetKey()
                : (tpl != null ? tpl.getPresetKey() : defaultPreset.presetKey());
        String title = snap != null && snap.titleText() != null ? snap.titleText()
                : (tpl != null ? tpl.getTitleText() : defaultPreset.titleText());
        String sub = snap != null && snap.subtitleText() != null ? snap.subtitleText()
                : (tpl != null ? tpl.getSubtitleText() : defaultPreset.subtitleText());
        String pri = snap != null && snap.primaryColor() != null ? snap.primaryColor()
                : (tpl != null ? tpl.getPrimaryColor() : defaultPreset.primaryColor());
        String acc = snap != null && snap.accentColor() != null ? snap.accentColor()
                : (tpl != null ? tpl.getAccentColor() : defaultPreset.accentColor());
        String orient = snap != null && snap.orientation() != null ? snap.orientation()
                : (tpl != null ? tpl.getOrientation() : "LANDSCAPE");
        String bgStyle = snap != null && snap.backgroundStyle() != null ? snap.backgroundStyle()
                : (tpl != null ? tpl.getBackgroundStyle() : defaultPreset.backgroundStyle());
        String font = snap != null && snap.fontFamily() != null ? snap.fontFamily()
                : (tpl != null ? tpl.getFontFamily() : defaultPreset.fontFamily());
        String scale = snap != null && snap.fontSizeScale() != null ? snap.fontSizeScale()
                : (tpl != null ? tpl.getFontSizeScale() : "MEDIUM");
        String align = snap != null && snap.textAlignment() != null ? snap.textAlignment()
                : (tpl != null ? tpl.getTextAlignment() : "CENTER");
        String dir = snap != null && snap.directorLabel() != null ? snap.directorLabel()
                : (tpl != null ? tpl.getDirectorLabel() : "Tournament Director");
        String dirDesig = snap != null && snap.directorDesignation() != null ? snap.directorDesignation()
                : (tpl != null ? tpl.getDirectorDesignation() : "Organizer Signatory");
        String ref = snap != null && snap.refereeLabel() != null ? snap.refereeLabel()
                : (tpl != null ? tpl.getRefereeLabel() : "Chief Referee");
        String refDesig = snap != null && snap.refereeDesignation() != null ? snap.refereeDesignation()
                : (tpl != null ? tpl.getRefereeDesignation() : "Technical Official");
        boolean qr = snap != null ? snap.showQr() : (tpl == null || tpl.isShowQr());
        boolean includePhoto = snap != null ? snap.includePlayerPhoto() : (tpl == null || tpl.isIncludePlayerPhoto());

        UUID orgLogoId = snap != null ? (snap.orgLogoAssetId() != null ? snap.orgLogoAssetId() : meta.defaultOrgLogoAssetId())
                : (tpl != null && tpl.getOrgLogoAssetId() != null ? tpl.getOrgLogoAssetId() : meta.defaultOrgLogoAssetId());
        UUID tourneyLogoId = snap != null ? snap.tournamentLogoAssetId() : (tpl != null ? tpl.getTournamentLogoAssetId() : null);
        UUID sig1Id = snap != null ? snap.signature1AssetId() : (tpl != null ? tpl.getSignature1AssetId() : null);
        UUID sig2Id = snap != null ? snap.signature2AssetId() : (tpl != null ? tpl.getSignature2AssetId() : null);
        UUID bgImgId = snap != null ? snap.backgroundImageAssetId() : (tpl != null ? tpl.getBackgroundImageAssetId() : null);
        double bgOpacity = snap != null ? snap.backgroundOpacity() : (tpl != null ? tpl.getBackgroundOpacity() : 0.18);
        String layoutJson = snap != null ? snap.layoutConfigJson() : (tpl != null ? tpl.getLayoutConfigJson() : null);

        byte[] orgLogo = loadAssetBytesSafe(orgId, orgLogoId);
        byte[] tourneyLogo = loadAssetBytesSafe(orgId, tourneyLogoId);
        byte[] sig1Bytes = loadAssetBytesSafe(orgId, sig1Id);
        byte[] sig2Bytes = loadAssetBytesSafe(orgId, sig2Id);
        byte[] bgImgBytes = loadAssetBytesSafe(orgId, bgImgId);
        byte[] playerPhoto = includePhoto ? loadAssetBytesSafe(orgId, cert.getPlayerPhotoAssetId()) : null;

        CertificatePdfGenerator.CertificateLayoutOptions layoutOptions = parseLayoutOptions(layoutJson);

        String issueDate = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH)
                .withZone(ZoneOffset.UTC)
                .format(cert.getIssuedAt() != null ? cert.getIssuedAt() : Instant.now());

        return CertificatePdfGenerator.generatePdf(new CertificatePdfGenerator.CertificatePdfSpec(
                cType,
                presetKey,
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
                playerPhoto,
                sig1Bytes,
                sig2Bytes,
                bgImgBytes,
                bgOpacity,
                layoutOptions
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
            UUID orgId, UUID tournamentId, UUID categoryId, UUID regId, CertificateTemplateEntity tpl, String certType,
            String recipientName, String awardTitle, String categoryName, UUID photoAssetId, UUID actorUserId
    ) {
        if (!certRepo.existsByTournamentIdAndRegistrationIdAndAwardTitle(tournamentId, regId, awardTitle)) {
            CertificateEntity cert = new CertificateEntity();
            cert.setOrganizationId(orgId);
            cert.setTournamentId(tournamentId);
            cert.setCategoryId(categoryId);
            cert.setRegistrationId(regId);
            cert.setTemplateId(tpl != null ? tpl.getId() : null);
            cert.setCertificateType(certType);
            cert.setVerificationCode("MA-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
            cert.setRecipientName(recipientName);
            cert.setAwardTitle(awardTitle);
            cert.setCategoryName(categoryName);
            cert.setPlayerPhotoAssetId(photoAssetId);
            cert.setRenderedSpecJson(tpl != null ? serializeTemplateSnapshot(tpl) : null);
            cert.setStatus("ISSUED");
            cert.setIssuedByUserId(actorUserId);
            certRepo.saveAndFlush(cert);
        }
    }

    private record TemplateSnapshot(
            String templateType, String presetKey, String orientation, String backgroundStyle,
            String fontFamily, String fontSizeScale, String textAlignment, String titleText, String subtitleText,
            String primaryColor, String accentColor, boolean showQr, boolean includePlayerPhoto,
            UUID orgLogoAssetId, UUID tournamentLogoAssetId, UUID signature1AssetId, UUID signature2AssetId,
            UUID backgroundImageAssetId, double backgroundOpacity,
            String directorLabel, String directorDesignation, String refereeLabel, String refereeDesignation,
            String layoutConfigJson
    ) {}

    private String serializeTemplateSnapshot(CertificateTemplateEntity t) {
        try {
            return objectMapper.writeValueAsString(new TemplateSnapshot(
                    t.getTemplateType(), t.getPresetKey(), t.getOrientation(), t.getBackgroundStyle(),
                    t.getFontFamily(), t.getFontSizeScale(), t.getTextAlignment(), t.getTitleText(), t.getSubtitleText(),
                    t.getPrimaryColor(), t.getAccentColor(), t.isShowQr(), t.isIncludePlayerPhoto(),
                    t.getOrgLogoAssetId(), t.getTournamentLogoAssetId(), t.getSignature1AssetId(), t.getSignature2AssetId(),
                    t.getBackgroundImageAssetId(), t.getBackgroundOpacity(),
                    t.getDirectorLabel(), t.getDirectorDesignation(), t.getRefereeLabel(), t.getRefereeDesignation(),
                    t.getLayoutConfigJson()
            ));
        } catch (Exception ex) {
            return null;
        }
    }

    private TemplateSnapshot deserializeSnapshot(String json) {
        if (json == null || json.isBlank()) return null;
        try {
            return objectMapper.readValue(json, TemplateSnapshot.class);
        } catch (Exception ex) {
            return null;
        }
    }

    private CertificatePdfGenerator.CertificateLayoutOptions parseLayoutOptions(String layoutJson) {
        if (layoutJson == null || layoutJson.isBlank()) {
            return CertificatePdfGenerator.CertificateLayoutOptions.defaults();
        }
        try {
            CertificatePdfGenerator.CertificateLayoutOptions parsed = objectMapper.readValue(
                    layoutJson, CertificatePdfGenerator.CertificateLayoutOptions.class
            );
            return parsed != null ? parsed : CertificatePdfGenerator.CertificateLayoutOptions.defaults();
        } catch (Exception ex) {
            return CertificatePdfGenerator.CertificateLayoutOptions.defaults();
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
                t.getId(), t.getTournamentId(), t.getName(), t.getTemplateType(), t.getPresetKey(),
                t.getOrientation(), t.getBackgroundStyle(), t.getFontFamily(),
                t.getFontSizeScale(), t.getTextAlignment(),
                t.getTitleText(), t.getSubtitleText(), t.getPrimaryColor(), t.getAccentColor(),
                t.isShowQr(), t.isIncludePlayerPhoto(), t.getOrgLogoAssetId(), t.getTournamentLogoAssetId(),
                t.getSignature1AssetId(), t.getSignature2AssetId(), t.getBackgroundImageAssetId(),
                t.getBackgroundOpacity(), t.isOrgReusable(),
                t.getDirectorLabel(), t.getDirectorDesignation(), t.getRefereeLabel(), t.getRefereeDesignation(),
                t.getLayoutConfigJson(), t.getStatus()
        );
    }

    private Map<UUID, List<RecipientContactDto>> loadContactsByRegistration(UUID orgId, UUID tournamentId) {
        Map<UUID, List<RecipientContactDto>> map = new HashMap<>();
        jdbcTemplate.query("""
                SELECT r.id AS reg_id, p.full_name, p.phone, p.guardian_phone
                FROM registrations r
                JOIN registration_participants rp ON rp.registration_id = r.id
                JOIN players p ON p.id = rp.player_id
                WHERE r.tournament_id = ? AND r.organization_id = ?
                ORDER BY rp.created_at ASC, p.full_name ASC
                """, rs -> {
            UUID regId = rs.getObject("reg_id", UUID.class);
            String fullName = rs.getString("full_name");
            String rawPhone = rs.getString("phone");
            if (rawPhone == null || rawPhone.isBlank()) {
                rawPhone = rs.getString("guardian_phone");
            }
            String cleanPhone = rawPhone != null && !rawPhone.isBlank() ? rawPhone.trim() : null;
            String waDigits = normalizeWhatsappDigits(cleanPhone);
            map.computeIfAbsent(regId, ignored -> new ArrayList<>())
                    .add(new RecipientContactDto(fullName, cleanPhone, waDigits));
        }, tournamentId, orgId);
        return map;
    }

    static String normalizeWhatsappDigits(String phone) {
        if (phone == null || phone.isBlank()) return null;
        String digits = phone.replaceAll("[^0-9]", "");
        if (digits.startsWith("00") && digits.length() > 10) {
            digits = digits.substring(2);
        }
        if (digits.length() == 11 && digits.startsWith("0")) {
            digits = "91" + digits.substring(1);
        } else if (digits.length() == 10) {
            digits = "91" + digits;
        }
        return (digits.length() >= 8 && digits.length() <= 15) ? digits : null;
    }

    private CertificateDto toCertDto(CertificateEntity c, List<RecipientContactDto> contacts) {
        RecipientContactDto primary = contacts.stream()
                .filter(ct -> ct.whatsappDigits() != null || ct.phone() != null)
                .findFirst()
                .orElse(null);
        return new CertificateDto(
                c.getId(), c.getCategoryId(), c.getRegistrationId(), c.getTemplateId(),
                c.getCertificateType(), c.getVerificationCode(), c.getRecipientName(),
                c.getAwardTitle(), c.getCategoryName(), c.getPlayerPhotoAssetId(),
                c.getStatus(), c.getRevokedReason(), c.getIssuedAt(), c.getRevokedAt(),
                primary != null ? primary.phone() : null,
                primary != null ? primary.whatsappDigits() : null,
                contacts,
                c.getShareStatus(),
                c.getLastShareChannel(),
                c.getSharedAt(),
                c.getShareOpenedAt(),
                c.getShareCount(),
                c.getLastSharedPhone()
        );
    }
}
