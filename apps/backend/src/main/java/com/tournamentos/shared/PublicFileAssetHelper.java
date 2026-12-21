package com.tournamentos.shared;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Shared validated upload & tenant-isolated loader for player registration files & images.
 */
@Component
public class PublicFileAssetHelper {

    private static final long DEFAULT_MAX_BYTES = 5L * 1024L * 1024L;
    private static final Set<String> ALLOWED_MIMES = Set.of(
            "image/png", "image/jpeg", "image/webp", "application/pdf"
    );

    private final FileStorageService fileStorageService;
    private final JdbcTemplate jdbcTemplate;

    public PublicFileAssetHelper(FileStorageService fileStorageService, JdbcTemplate jdbcTemplate) {
        this.fileStorageService = fileStorageService;
        this.jdbcTemplate = jdbcTemplate;
    }

    public record UploadedAssetDto(UUID assetId, String filename, String mimeType, long byteSize) {}

    public record LoadedFileDto(String filename, String mimeType, byte[] bytes) {}

    public UploadedAssetDto storeUpload(
            UUID orgId,
            String ownerType,
            UUID ownerId,
            String originalFilename,
            String mimeType,
            byte[] content,
            Integer maxFileMb
    ) {
        long limit = maxFileMb != null && maxFileMb > 0 ? Math.min(maxFileMb, 10) * 1024L * 1024L : DEFAULT_MAX_BYTES;
        if (content == null || content.length == 0 || content.length > limit) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Uploaded file must be between 1 byte and " + (limit / (1024 * 1024)) + " MB.");
        }
        String normMime = mimeType != null ? mimeType.trim().toLowerCase(Locale.ROOT) : "";
        if (!ALLOWED_MIMES.contains(normMime) || !matchesMagic(normMime, content)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported or invalid file content. Allowed: PNG, JPEG, WEBP, PDF.");
        }

        UUID assetId = UUID.randomUUID();
        String ext = switch (normMime) {
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            case "application/pdf" -> ".pdf";
            default -> ".jpg";
        };
        String safeName = originalFilename != null && !originalFilename.isBlank()
                ? originalFilename.replaceAll("[^A-Za-z0-9._-]", "_")
                : ("upload" + ext);
        if (safeName.length() > 200) safeName = safeName.substring(safeName.length() - 200);
        String storageKey = "orgs/" + orgId + "/" + ownerType.toLowerCase(Locale.ROOT) + "/" + assetId + ext;
        fileStorageService.store(storageKey, content, normMime);

        jdbcTemplate.update("""
                INSERT INTO file_assets
                    (id, organization_id, owner_type, owner_id, storage_key, original_filename, mime_type, byte_size, sha256)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, assetId, orgId, ownerType, ownerId, storageKey, safeName, normMime, (long) content.length, TokenHashUtil.sha256Hex(content));

        return new UploadedAssetDto(assetId, safeName, normMime, content.length);
    }

    public LoadedFileDto loadOwnedAsset(UUID orgId, UUID assetId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT storage_key, original_filename, mime_type
                FROM file_assets
                WHERE id = ? AND organization_id = ?
                """, assetId, orgId);
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "File asset not found.");
        }
        Map<String, Object> r = rows.get(0);
        byte[] bytes = fileStorageService.load(String.valueOf(r.get("storage_key")));
        return new LoadedFileDto(String.valueOf(r.get("original_filename")), String.valueOf(r.get("mime_type")), bytes);
    }

    public boolean assetExistsForOrg(UUID orgId, UUID assetId) {
        Integer cnt = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM file_assets WHERE id = ? AND organization_id = ?",
                Integer.class, assetId, orgId
        );
        return cnt != null && cnt > 0;
    }

    private boolean matchesMagic(String mime, byte[] b) {
        if ("image/png".equals(mime) && b.length >= 4) {
            return b[0] == (byte) 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47;
        }
        if ("image/jpeg".equals(mime) && b.length >= 3) {
            return b[0] == (byte) 0xFF && b[1] == (byte) 0xD8 && b[2] == (byte) 0xFF;
        }
        if ("image/webp".equals(mime) && b.length >= 12) {
            return b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                    && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P';
        }
        if ("application/pdf".equals(mime) && b.length >= 4) {
            return b[0] == '%' && b[1] == 'P' && b[2] == 'D' && b[3] == 'F';
        }
        return false;
    }
}
