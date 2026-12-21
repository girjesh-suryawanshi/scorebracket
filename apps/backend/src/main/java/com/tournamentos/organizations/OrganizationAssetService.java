package com.tournamentos.organizations;

import com.tournamentos.shared.FileStorageService;
import com.tournamentos.shared.TokenHashUtil;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class OrganizationAssetService {

    private static final Set<String> ALLOWED_IMAGE_MIME = Set.of("image/png", "image/jpeg", "image/webp");

    private final FileAssetRepository fileAssetRepository;
    private final FileStorageService fileStorageService;

    OrganizationAssetService(FileAssetRepository fileAssetRepository, FileStorageService fileStorageService) {
        this.fileAssetRepository = fileAssetRepository;
        this.fileStorageService = fileStorageService;
    }

    public record StoredAsset(UUID assetId, String mimeType, long byteSize) {
    }

    public record LoadedAsset(String mimeType, String originalFilename, byte[] bytes) {
    }

    @Transactional
    public StoredAsset storeValidatedImage(
            UUID orgId,
            String ownerType,
            UUID ownerId,
            String filename,
            String mimeType,
            byte[] content,
            long maxBytes
    ) {
        if (content == null || content.length == 0 || content.length > maxBytes) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Image exceeds allowed size limit.");
        }
        String normalizedMime = mimeType != null ? mimeType.toLowerCase(Locale.ROOT) : "";
        if (!ALLOWED_IMAGE_MIME.contains(normalizedMime) || !matchesMagicBytes(normalizedMime, content)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "File must be a valid PNG, JPEG, or WEBP image.");
        }
        UUID assetId = UUID.randomUUID();
        String ext = switch (normalizedMime) {
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            default -> ".jpg";
        };
        String storageKey = "orgs/" + orgId + "/" + ownerType.toLowerCase(Locale.ROOT) + "/" + assetId + ext;
        fileStorageService.store(storageKey, content, normalizedMime);
        fileAssetRepository.save(new FileAssetEntity(
                assetId,
                orgId,
                ownerType,
                ownerId,
                storageKey,
                filename != null && !filename.isBlank() ? filename : ("image" + ext),
                normalizedMime,
                content.length,
                TokenHashUtil.sha256Hex(content),
                Instant.now()
        ));
        return new StoredAsset(assetId, normalizedMime, content.length);
    }

    @Transactional(readOnly = true)
    public LoadedAsset loadAsset(UUID orgId, UUID assetId) {
        FileAssetEntity asset = fileAssetRepository.findById(assetId)
                .filter(a -> orgId.equals(a.getOrganizationId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Asset not found."));
        return new LoadedAsset(asset.getMimeType(), asset.getOriginalFilename(), fileStorageService.load(asset.getStorageKey()));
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
