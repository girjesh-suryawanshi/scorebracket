package com.tournamentos.organizations;

import com.tournamentos.audit.AuditService;
import com.tournamentos.shared.FileStorageService;
import com.tournamentos.shared.TokenHashUtil;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class OrganizationService {

    private static final long MAX_LOGO_BYTES = 2L * 1024L * 1024L;
    private static final Set<String> ALLOWED_MIME = Set.of("image/png", "image/jpeg", "image/webp");

    private final OrganizationRepository organizationRepository;
    private final FileAssetRepository fileAssetRepository;
    private final FileStorageService fileStorageService;
    private final AuditService auditService;
    private final ApplicationEventPublisher eventPublisher;

    OrganizationService(
            OrganizationRepository organizationRepository,
            FileAssetRepository fileAssetRepository,
            FileStorageService fileStorageService,
            AuditService auditService,
            ApplicationEventPublisher eventPublisher
    ) {
        this.organizationRepository = organizationRepository;
        this.fileAssetRepository = fileAssetRepository;
        this.fileStorageService = fileStorageService;
        this.auditService = auditService;
        this.eventPublisher = eventPublisher;
    }

    @Transactional
    public OrganizationDto createOrganization(
            String name,
            String country,
            String contactEmail,
            String contactPhone,
            UUID actorUserId
    ) {
        String baseSlug = name.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-|-$", "");
        if (baseSlug.isBlank()) {
            baseSlug = "org";
        }
        String slug = baseSlug;
        int suffix = 1;
        while (organizationRepository.existsBySlug(slug)) {
            slug = baseSlug + "-" + (++suffix);
        }

        OrganizationEntity entity = new OrganizationEntity(
                UUID.randomUUID(),
                name.trim(),
                slug,
                "CLUB",
                country.trim(),
                "Asia/Kolkata",
                contactEmail,
                contactPhone,
                Instant.now()
        );
        OrganizationEntity saved = organizationRepository.save(entity);
        auditService.record(saved.getId(), actorUserId, "ORGANIZATION_CREATED", "ORGANIZATION", saved.getId().toString(), null);
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public OrganizationDto getOrganization(UUID orgId) {
        return toDto(findOrThrow(orgId));
    }

    @Transactional
    public OrganizationDto completeOnboarding(UUID orgId, UUID actorUserId, OnboardingRequestDto request) {
        OrganizationEntity org = findOrThrow(orgId);
        org.updateOnboarding(
                request.orgType().trim().toUpperCase(Locale.ROOT),
                request.timezone().trim(),
                request.contactEmail().trim().toLowerCase(Locale.ROOT),
                request.contactPhone().trim()
        );
        OrganizationEntity saved = organizationRepository.save(org);
        auditService.record(orgId, actorUserId, "ORGANIZATION_ONBOARDED", "ORGANIZATION", orgId.toString(), null);
        eventPublisher.publishEvent(new OrganizationOnboardedEvent(orgId, actorUserId, saved.getName()));
        return toDto(saved);
    }

    @Transactional
    public OrganizationDto updateSettings(UUID orgId, UUID actorUserId, OrganizationUpdateRequestDto request) {
        OrganizationEntity org = findOrThrow(orgId);
        org.updateSettings(
                request.name().trim(),
                request.orgType().trim().toUpperCase(Locale.ROOT),
                request.country().trim(),
                request.timezone().trim(),
                request.defaultLocale().trim(),
                request.contactEmail() != null && !request.contactEmail().isBlank()
                        ? request.contactEmail().trim().toLowerCase(Locale.ROOT)
                        : null,
                request.contactPhone() != null && !request.contactPhone().isBlank()
                        ? request.contactPhone().trim()
                        : null,
                request.brandColor().trim().toUpperCase(Locale.ROOT)
        );
        OrganizationEntity saved = organizationRepository.save(org);
        auditService.record(orgId, actorUserId, "ORGANIZATION_SETTINGS_UPDATED", "ORGANIZATION", orgId.toString(), null);
        return toDto(saved);
    }

    @Transactional
    public OrganizationDto uploadLogo(UUID orgId, UUID actorUserId, String filename, String mimeType, byte[] content) {
        if (content == null || content.length == 0 || content.length > MAX_LOGO_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Logo must be between 1 byte and 2 MB.");
        }
        String normalizedMime = mimeType != null ? mimeType.toLowerCase(Locale.ROOT) : "";
        if (!ALLOWED_MIME.contains(normalizedMime) || !matchesMagicBytes(normalizedMime, content)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Logo must be a valid PNG, JPEG, or WEBP image.");
        }

        OrganizationEntity org = findOrThrow(orgId);
        UUID assetId = UUID.randomUUID();
        String ext = switch (normalizedMime) {
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            default -> ".jpg";
        };
        String storageKey = "orgs/" + orgId + "/branding/logo-" + assetId + ext;
        fileStorageService.store(storageKey, content, normalizedMime);

        FileAssetEntity asset = new FileAssetEntity(
                assetId,
                orgId,
                "ORGANIZATION_LOGO",
                orgId,
                storageKey,
                filename != null ? filename : ("logo" + ext),
                normalizedMime,
                content.length,
                TokenHashUtil.sha256Hex(content),
                Instant.now()
        );
        fileAssetRepository.save(asset);
        org.setLogoAssetId(assetId);
        OrganizationEntity saved = organizationRepository.save(org);
        auditService.record(orgId, actorUserId, "ORGANIZATION_LOGO_UPDATED", "FILE_ASSET", assetId.toString(), null);
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public LogoBinary loadLogo(UUID orgId) {
        OrganizationEntity org = findOrThrow(orgId);
        if (org.getLogoAssetId() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Organization logo not found.");
        }
        FileAssetEntity asset = fileAssetRepository.findById(org.getLogoAssetId())
                .filter(a -> orgId.equals(a.getOrganizationId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Logo asset not found."));
        return new LogoBinary(asset.getMimeType(), fileStorageService.load(asset.getStorageKey()));
    }

    public record LogoBinary(String mimeType, byte[] bytes) {
    }

    private OrganizationEntity findOrThrow(UUID orgId) {
        return organizationRepository.findById(orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Organization not found."));
    }

    private OrganizationDto toDto(OrganizationEntity org) {
        return new OrganizationDto(
                org.getId(),
                org.getName(),
                org.getSlug(),
                org.getOrgType(),
                org.getCountry(),
                org.getTimezone(),
                org.getDefaultLocale(),
                org.getBrandColor(),
                org.getContactEmail(),
                org.getContactPhone(),
                org.getLogoAssetId(),
                org.getOnboardingCompletedAt(),
                org.getStatus()
        );
    }

    private boolean matchesMagicBytes(String mimeType, byte[] b) {
        if ("image/png".equals(mimeType) && b.length >= 4) {
            return b[0] == (byte) 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47;
        }
        if ("image/jpeg".equals(mimeType) && b.length >= 3) {
            return b[0] == (byte) 0xFF && b[1] == (byte) 0xD8 && b[2] == (byte) 0xFF;
        }
        if ("image/webp".equals(mimeType) && b.length >= 12) {
            return b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                    && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P';
        }
        return false;
    }
}
