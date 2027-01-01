package com.tournamentos.players;

import com.tournamentos.audit.AuditService;
import com.tournamentos.shared.PublicFileAssetHelper;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Period;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class PlayerService {

    private static final int MAX_IMPORT_BYTES = 2 * 1024 * 1024;
    private static final int MAX_IMPORT_ROWS = 500;

    private final PlayerRepository playerRepo;
    private final PlayerProfileRepository profileRepo;
    private final ConsentRecordRepository consentRepo;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;
    private final PublicFileAssetHelper fileAssetHelper;

    PlayerService(
            PlayerRepository playerRepo,
            PlayerProfileRepository profileRepo,
            ConsentRecordRepository consentRepo,
            AuditService auditService,
            JdbcTemplate jdbcTemplate,
            PublicFileAssetHelper fileAssetHelper
    ) {
        this.playerRepo = playerRepo;
        this.profileRepo = profileRepo;
        this.consentRepo = consentRepo;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
        this.fileAssetHelper = fileAssetHelper;
    }

    public record RatingHistoryDto(UUID matchId, String matchCode, int oldElo, int newElo, int delta, Instant createdAt) {}
    public record HeadToHeadDto(UUID opponentPlayerId, String opponentName, int wins, int losses, String lastScore) {}
    public record PlayerStatsDto(
            UUID playerId,
            String fullName,
            int eloRating,
            int matchesPlayed,
            int matchesWon,
            List<RatingHistoryDto> ratingHistory,
            List<HeadToHeadDto> headToHead
    ) {}

    public record PlayerDto(
            UUID id,
            UUID organizationId,
            String playerCode,
            String fullName,
            String email,
            String phone,
            String gender,
            LocalDate dateOfBirth,
            String clubName,
            String city,
            String country,
            String verificationStatus,
            boolean minor,
            boolean guardianConsentRecorded,
            String guardianName,
            String guardianPhone,
            String playingHand,
            String baiId,
            int rankingPoints,
            UUID photoAssetId,
            String photoUrl,
            String customAttributesJson
    ) {}

    public record CreatePlayerRequest(
            @NotBlank @Size(max = 140) String fullName,
            @Size(max = 180) String email,
            @Size(max = 32) String phone,
            @NotBlank @Size(max = 24) String gender,
            LocalDate dateOfBirth,
            @Size(max = 160) String clubName,
            @Size(max = 100) String city,
            @Size(max = 80) String country,
            @Size(max = 140) String guardianName,
            @Size(max = 32) String guardianPhone,
            @Size(max = 180) String guardianEmail,
            String playingHand,
            String baiId,
            Integer rankingPoints,
            Boolean allowDuplicate,
            String customAttributesJson,
            UUID photoAssetId
    ) {
        public CreatePlayerRequest(
                String fullName, String email, String phone, String gender, LocalDate dateOfBirth,
                String clubName, String city, String country, String guardianName, String guardianPhone,
                String guardianEmail, String playingHand, String baiId, Integer rankingPoints, Boolean allowDuplicate
        ) {
            this(fullName, email, phone, gender, dateOfBirth, clubName, city, country, guardianName, guardianPhone,
                    guardianEmail, playingHand, baiId, rankingPoints, allowDuplicate, null, null);
        }
    }

    public record ConsentRequest(
            @NotBlank @Size(max = 140) String guardianName,
            @Size(max = 32) String guardianPhone,
            @Size(max = 180) String guardianEmail
    ) {}

    public record ImportRowResultDto(
            int rowNumber,
            String fullName,
            String email,
            String gender,
            String clubName,
            String status,
            String message
    ) {}

    public record ImportPreviewResponse(
            int totalRows,
            int validRows,
            int errorRows,
            List<ImportRowResultDto> rows
    ) {}

    public record BulkPlayerActionRequest(
            String action,
            String scope,
            List<UUID> playerIds,
            String reason
    ) {}

    public record BulkPlayerFailureDto(
            UUID playerId,
            String playerCode,
            String fullName,
            String reason
    ) {}

    public record BulkPlayerActionResultDto(
            String action,
            String scope,
            int processed,
            int succeeded,
            int skipped,
            int failed,
            List<BulkPlayerFailureDto> failures,
            String summary
    ) {}

    public record StatusReasonRequest(String reason) {}

    @Transactional(readOnly = true)
    public List<PlayerDto> listPlayers(UUID orgId, String search, String statusFilter) {
        String q = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        String st = statusFilter == null ? "" : statusFilter.trim().toUpperCase(Locale.ROOT);
        return playerRepo.findByOrganizationIdAndDeletedAtIsNullOrderByCreatedAtDesc(orgId).stream()
                .filter(p -> st.isEmpty() || "ALL".equals(st) || st.equals(p.getVerificationStatus()))
                .filter(p -> q.isEmpty()
                        || p.getFullName().toLowerCase(Locale.ROOT).contains(q)
                        || p.getPlayerCode().toLowerCase(Locale.ROOT).contains(q)
                        || (p.getEmail() != null && p.getEmail().toLowerCase(Locale.ROOT).contains(q)))
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public PlayerDto getPlayer(UUID orgId, UUID playerId) {
        return toDto(findOwned(orgId, playerId));
    }

    @Transactional(readOnly = true)
    public void verifyPlayerReadyForRegistration(UUID orgId, UUID playerId) {
        PlayerEntity p = findOwned(orgId, playerId);
        if (p.isMinor() && !consentRepo.existsByPlayerIdAndAcceptedTrue(p.getId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Minor player requires recorded guardian consent before registering: " + p.getFullName());
        }
    }

    @Transactional(readOnly = true)
    public void verifyPlayerCategoryEligibility(UUID orgId, UUID playerId, String ageGroup, String discipline) {
        verifyPlayerCategoryEligibility(orgId, playerId, ageGroup, discipline, false);
    }

    @Transactional(readOnly = true)
    public void verifyPlayerCategoryEligibility(
            UUID orgId,
            UUID playerId,
            String ageGroup,
            String discipline,
            boolean bypassAgeCriteria
    ) {
        verifyPlayerReadyForRegistration(orgId, playerId);
        if (bypassAgeCriteria) {
            return;
        }
        PlayerEntity p = findOwned(orgId, playerId);
        String ag = ageGroup != null ? ageGroup.trim().toUpperCase(Locale.ROOT) : "";
        String disc = discipline != null ? discipline.trim().toUpperCase(Locale.ROOT) : "";
        boolean veterans45 = "WEIGHT_RUNNER".equals(ag)
                || "VETERANS".equals(ag)
                || "45+".equals(ag)
                || "AGE_45_PLUS".equals(ag)
                || ag.contains("WEIGHT")
                || ag.contains("VETERAN")
                || "WEIGHT_RUNNER".equals(disc)
                || "VETERANS".equals(disc)
                || "WR".equals(disc)
                || "WRD".equals(disc)
                || "WRXD".equals(disc)
                || "WR_DOUBLES".equals(disc)
                || "WR_XD".equals(disc);
        if (veterans45) {
            if (p.getDateOfBirth() == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Veterans (Age > 45) category requires Date of Birth on file for player: " + p.getFullName());
            }
            int ageYears = java.time.Period.between(p.getDateOfBirth(), java.time.LocalDate.now()).getYears();
            if (ageYears <= 45) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Veterans category requires participant age strictly greater than 45 (player "
                                + p.getFullName() + " is " + ageYears + ").");
            }
        }
    }

    @Transactional
    public PlayerDto create(UUID orgId, UUID actorUserId, CreatePlayerRequest req) {
        String email = req.email() != null && !req.email().isBlank() ? req.email().trim().toLowerCase(Locale.ROOT) : null;
        if (email != null && !Boolean.TRUE.equals(req.allowDuplicate())
                && playerRepo.findFirstByOrganizationIdAndEmailIgnoreCaseAndDeletedAtIsNull(orgId, email).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Duplicate player detected with email " + email + ". Confirm duplicate override or select existing player.");
        }

        boolean minor = computeIsMinor(req.dateOfBirth());
        Instant now = Instant.now();
        long seq = playerRepo.countByOrganizationIdAndDeletedAtIsNull(orgId) + 1;
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase(Locale.ROOT);
        String code = String.format("PID-%04d-%s", seq, suffix);

        PlayerEntity entity = new PlayerEntity(
                UUID.randomUUID(),
                orgId,
                code,
                sanitizeText(req.fullName()),
                email,
                req.phone() != null ? req.phone().trim() : null,
                req.gender().trim().toUpperCase(Locale.ROOT),
                req.dateOfBirth(),
                req.clubName() != null ? sanitizeText(req.clubName()) : null,
                req.city() != null ? sanitizeText(req.city()) : null,
                req.country() != null && !req.country().isBlank() ? req.country().trim() : "India",
                minor,
                req.guardianName() != null ? sanitizeText(req.guardianName()) : null,
                req.guardianPhone() != null ? req.guardianPhone().trim() : null,
                req.guardianEmail() != null ? req.guardianEmail().trim().toLowerCase(Locale.ROOT) : null,
                now
        );
        if (req.customAttributesJson() != null && !req.customAttributesJson().isBlank()) {
            entity.setCustomAttributesJson(req.customAttributesJson(), now);
        }
        if (req.photoAssetId() != null) {
            entity.setPhotoAssetId(req.photoAssetId(), now);
        }
        PlayerEntity saved = playerRepo.save(entity);

        profileRepo.save(new PlayerProfileEntity(
                UUID.randomUUID(),
                saved.getId(),
                req.playingHand() != null && !req.playingHand().isBlank() ? req.playingHand().trim().toUpperCase(Locale.ROOT) : "RIGHT",
                req.baiId() != null ? req.baiId().trim() : null,
                null,
                req.rankingPoints() != null ? req.rankingPoints() : 0,
                now
        ));

        if (minor && req.guardianName() != null && !req.guardianName().isBlank()) {
            consentRepo.save(new ConsentRecordEntity(
                    UUID.randomUUID(), orgId, saved.getId(),
                    req.guardianName().trim(), req.guardianPhone(), req.guardianEmail(), null, now
            ));
        }

        auditService.record(orgId, actorUserId, "PLAYER_CREATED", "PLAYER", saved.getId().toString(), null);
        return toDto(saved);
    }

    @Transactional
    public PlayerDto update(UUID orgId, UUID playerId, UUID actorUserId, CreatePlayerRequest req, String verificationStatus) {
        PlayerEntity p = findOwned(orgId, playerId);
        boolean minor = computeIsMinor(req.dateOfBirth());
        Instant now = Instant.now();
        p.update(
                sanitizeText(req.fullName()),
                req.email() != null && !req.email().isBlank() ? req.email().trim().toLowerCase(Locale.ROOT) : null,
                req.phone() != null ? req.phone().trim() : null,
                req.gender().trim().toUpperCase(Locale.ROOT),
                req.dateOfBirth(),
                req.clubName() != null ? sanitizeText(req.clubName()) : null,
                req.city() != null ? sanitizeText(req.city()) : null,
                req.country() != null && !req.country().isBlank() ? req.country().trim() : p.getCountry(),
                minor,
                req.guardianName() != null ? sanitizeText(req.guardianName()) : p.getGuardianName(),
                req.guardianPhone() != null ? req.guardianPhone().trim() : p.getGuardianPhone(),
                req.guardianEmail() != null ? req.guardianEmail().trim().toLowerCase(Locale.ROOT) : p.getGuardianEmail(),
                verificationStatus,
                now
        );
        if (req.customAttributesJson() != null) {
            p.setCustomAttributesJson(req.customAttributesJson(), now);
        }
        if (req.photoAssetId() != null) {
            p.setPhotoAssetId(req.photoAssetId(), now);
        }
        PlayerEntity saved = playerRepo.save(p);
        profileRepo.findByPlayerId(playerId).ifPresent(prof -> {
            prof.update(
                    req.playingHand() != null && !req.playingHand().isBlank() ? req.playingHand().trim().toUpperCase(Locale.ROOT) : prof.getPlayingHand(),
                    req.baiId() != null ? req.baiId().trim() : prof.getBaiId(),
                    prof.getBwfId(),
                    req.rankingPoints() != null ? req.rankingPoints() : prof.getRankingPoints(),
                    prof.getEmergencyContactName(),
                    prof.getEmergencyContactPhone(),
                    prof.getNotes(),
                    now
            );
            profileRepo.save(prof);
        });
        auditService.record(orgId, actorUserId, "PLAYER_UPDATED", "PLAYER", playerId.toString(), null);
        return toDto(saved);
    }

    @Transactional
    public void syncCustomAttributesAndPhoto(UUID orgId, UUID playerId, String customAttributesJson, UUID photoAssetId) {
        PlayerEntity p = findOwned(orgId, playerId);
        Instant now = Instant.now();
        boolean changed = false;
        if (customAttributesJson != null && !customAttributesJson.isBlank()) {
            p.setCustomAttributesJson(customAttributesJson, now);
            changed = true;
        }
        if (photoAssetId != null && p.getPhotoAssetId() == null) {
            p.setPhotoAssetId(photoAssetId, now);
            changed = true;
        }
        if (changed) {
            playerRepo.save(p);
        }
    }

    @Transactional
    public PlayerDto recordConsent(UUID orgId, UUID playerId, UUID actorUserId, ConsentRequest req, String clientIp) {
        PlayerEntity p = findOwned(orgId, playerId);
        Instant now = Instant.now();
        consentRepo.save(new ConsentRecordEntity(
                UUID.randomUUID(), orgId, playerId,
                sanitizeText(req.guardianName()), req.guardianPhone(), req.guardianEmail(), clientIp, now
        ));
        p.update(
                p.getFullName(), p.getEmail(), p.getPhone(), p.getGender(),
                p.getDateOfBirth(), p.getClubName(), p.getCity(), p.getCountry(),
                p.isMinor(), sanitizeText(req.guardianName()), req.guardianPhone(), req.guardianEmail(),
                p.getVerificationStatus(), now
        );
        playerRepo.save(p);
        auditService.record(orgId, actorUserId, "MINOR_CONSENT_RECORDED", "PLAYER", playerId.toString(), null);
        return toDto(p);
    }

    @Transactional(readOnly = true)
    public ImportPreviewResponse previewCsvImport(UUID orgId, byte[] csvBytes) {
        List<ParsedCsvRow> parsed = parseAndValidateCsv(orgId, csvBytes);
        int valid = (int) parsed.stream().filter(r -> "VALID".equals(r.status)).count();
        List<ImportRowResultDto> results = parsed.stream()
                .map(r -> new ImportRowResultDto(r.rowNumber, r.fullName, r.email, r.gender, r.clubName, r.status, r.message))
                .toList();
        return new ImportPreviewResponse(results.size(), valid, results.size() - valid, results);
    }

    @Transactional
    public ImportPreviewResponse commitCsvImport(UUID orgId, UUID actorUserId, byte[] csvBytes) {
        List<ParsedCsvRow> parsed = parseAndValidateCsv(orgId, csvBytes);
        List<ImportRowResultDto> results = new ArrayList<>();
        int imported = 0;
        for (ParsedCsvRow row : parsed) {
            if ("VALID".equals(row.status)) {
                create(orgId, actorUserId, new CreatePlayerRequest(
                        row.fullName, row.email, row.phone, row.gender,
                        null, row.clubName, null, "India", null, null, null, "RIGHT", null, 0, true
                ));
                imported++;
                results.add(new ImportRowResultDto(row.rowNumber, row.fullName, row.email, row.gender, row.clubName, "IMPORTED", "Created player"));
            } else {
                results.add(new ImportRowResultDto(row.rowNumber, row.fullName, row.email, row.gender, row.clubName, row.status, row.message));
            }
        }
        auditService.record(orgId, actorUserId, "PLAYERS_BULK_IMPORTED", "PLAYER", orgId.toString(), "{\"imported\":" + imported + "}");
        return new ImportPreviewResponse(results.size(), imported, results.size() - imported, results);
    }

    private List<ParsedCsvRow> parseAndValidateCsv(UUID orgId, byte[] csvBytes) {
        if (csvBytes == null || csvBytes.length == 0 || csvBytes.length > MAX_IMPORT_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "CSV file must be between 1 byte and 2 MB.");
        }
        String text = new String(csvBytes, StandardCharsets.UTF_8);
        String[] lines = text.split("\\r?\\n");
        if (lines.length < 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "CSV must include header row and at least one data row.");
        }
        if (lines.length - 1 > MAX_IMPORT_ROWS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "CSV exceeds max 500 rows per import batch.");
        }

        Set<String> seenEmails = new HashSet<>();
        List<ParsedCsvRow> rows = new ArrayList<>();
        for (int i = 1; i < lines.length; i++) {
            String raw = lines[i].trim();
            if (raw.isEmpty()) continue;
            String[] cols = raw.split(",", -1);
            String fullName = cols.length > 0 ? cols[0].trim() : "";
            String email = cols.length > 1 ? cols[1].trim().toLowerCase(Locale.ROOT) : "";
            String phone = cols.length > 2 ? cols[2].trim() : "";
            String gender = cols.length > 3 && !cols[3].trim().isEmpty() ? cols[3].trim().toUpperCase(Locale.ROOT) : "MALE";
            String club = cols.length > 4 ? cols[4].trim() : "";

            if (isDangerousCell(fullName) || isDangerousCell(email) || isDangerousPhone(phone) || isDangerousCell(club)) {
                rows.add(new ParsedCsvRow(i + 1, fullName, email, phone, gender, club, "ERROR", "Rejected formula/XSS injection payload."));
                continue;
            }
            if (fullName.isBlank()) {
                rows.add(new ParsedCsvRow(i + 1, fullName, email, phone, gender, club, "ERROR", "Missing full_name."));
                continue;
            }
            if (!Set.of("MALE", "FEMALE", "OTHER").contains(gender)) {
                rows.add(new ParsedCsvRow(i + 1, fullName, email, phone, gender, club, "ERROR", "Invalid gender (MALE/FEMALE/OTHER)."));
                continue;
            }
            if (!email.isBlank() && (!seenEmails.add(email) || playerRepo.findFirstByOrganizationIdAndEmailIgnoreCaseAndDeletedAtIsNull(orgId, email).isPresent())) {
                rows.add(new ParsedCsvRow(i + 1, fullName, email, phone, gender, club, "DUPLICATE", "Email already exists in organization or batch."));
                continue;
            }
            rows.add(new ParsedCsvRow(i + 1, fullName, email.isBlank() ? null : email, phone.isBlank() ? null : phone, gender, club.isBlank() ? null : club, "VALID", "Ready to import"));
        }
        return rows;
    }

    private boolean isDangerousPhone(String val) {
        if (val == null || val.isEmpty()) return false;
        if (val.matches("^\\+?[0-9][0-9 \\-()]{4,24}$")) {
            return false;
        }
        return isDangerousCell(val);
    }

    private boolean isDangerousCell(String val) {
        if (val == null || val.isEmpty()) return false;
        char first = val.charAt(0);
        if (first == '=' || first == '+' || first == '@' || first == '\t' || first == '\r') {
            return true;
        }
        if (first == '-' && !val.matches("^-[0-9]+$")) {
            return true;
        }
        String lower = val.toLowerCase(Locale.ROOT);
        return lower.contains("<script") || lower.contains("javascript:") || lower.contains("<img") || lower.contains("onerror=");
    }

    private String sanitizeText(String raw) {
        return raw == null ? "" : raw.trim().replaceAll("<[^>]*>", "");
    }

    private boolean computeIsMinor(LocalDate dob) {
        if (dob == null) return false;
        return Period.between(dob, LocalDate.now()).getYears() < 18;
    }

    @Transactional(readOnly = true)
    public PlayerStatsDto getPlayerStatsAndHeadToHead(UUID orgId, UUID playerId) {
        PlayerEntity p = findOwned(orgId, playerId);
        Map<String, Object> statsRow = jdbcTemplate.queryForMap(
                "SELECT elo_rating, matches_played, matches_won FROM players WHERE id = ? AND organization_id = ?",
                playerId, orgId);

        List<RatingHistoryDto> history = jdbcTemplate.query("""
                SELECT h.match_id, m.match_code, h.old_elo, h.new_elo, h.delta, h.created_at
                FROM player_rating_history h
                JOIN matches m ON m.id = h.match_id
                WHERE h.player_id = ? AND h.organization_id = ?
                ORDER BY h.created_at DESC
                LIMIT 25
                """, (rs, idx) -> new RatingHistoryDto(
                UUID.fromString(rs.getString("match_id")),
                rs.getString("match_code"),
                rs.getInt("old_elo"),
                rs.getInt("new_elo"),
                rs.getInt("delta"),
                rs.getTimestamp("created_at").toInstant()
        ), playerId, orgId);

        Map<UUID, HeadToHeadDto> h2hMap = new HashMap<>();
        jdbcTemplate.query("""
                SELECT m.id AS match_id, m.winner_registration_id, m.score_summary,
                       my_rp.registration_id AS my_reg_id,
                       opp_p.id AS opp_id, opp_p.full_name AS opp_name
                FROM matches m
                JOIN match_participants my_mp ON my_mp.match_id = m.id
                JOIN registration_participants my_rp ON my_rp.registration_id = my_mp.registration_id AND my_rp.player_id = ?
                JOIN match_participants opp_mp ON opp_mp.match_id = m.id AND opp_mp.registration_id <> my_mp.registration_id
                JOIN registration_participants opp_rp ON opp_rp.registration_id = opp_mp.registration_id AND opp_rp.active_flag = TRUE
                JOIN players opp_p ON opp_p.id = opp_rp.player_id
                WHERE m.organization_id = ? AND m.status = 'COMPLETED' AND m.is_bye = FALSE
                  AND m.winner_registration_id IS NOT NULL
                ORDER BY m.completed_at DESC NULLS LAST
                """, rs -> {
            UUID oppId = UUID.fromString(rs.getString("opp_id"));
            String oppName = rs.getString("opp_name");
            UUID winReg = UUID.fromString(rs.getString("winner_registration_id"));
            UUID myReg = UUID.fromString(rs.getString("my_reg_id"));
            boolean iWon = winReg.equals(myReg);
            String score = rs.getString("score_summary");
            HeadToHeadDto cur = h2hMap.get(oppId);
            if (cur == null) {
                h2hMap.put(oppId, new HeadToHeadDto(oppId, oppName, iWon ? 1 : 0, iWon ? 0 : 1, score));
            } else {
                h2hMap.put(oppId, new HeadToHeadDto(
                        oppId, oppName, cur.wins() + (iWon ? 1 : 0), cur.losses() + (iWon ? 0 : 1),
                        cur.lastScore() != null ? cur.lastScore() : score
                ));
            }
        }, playerId, orgId);

        return new PlayerStatsDto(
                p.getId(), p.getFullName(),
                ((Number) statsRow.get("elo_rating")).intValue(),
                ((Number) statsRow.get("matches_played")).intValue(),
                ((Number) statsRow.get("matches_won")).intValue(),
                history,
                new ArrayList<>(h2hMap.values())
        );
    }

    @Transactional
    public PlayerDto uploadPhoto(UUID orgId, UUID playerId, UUID actorUserId, String filename, String mimeType, byte[] bytes) {
        PlayerEntity p = findOwned(orgId, playerId);
        String normMime = mimeType != null ? mimeType.trim().toLowerCase(Locale.ROOT) : "";
        if (!Set.of("image/png", "image/jpeg", "image/webp").contains(normMime)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Player photo must be a PNG, JPEG, or WEBP image.");
        }
        var stored = fileAssetHelper.storeUpload(orgId, "PLAYER_PHOTO", playerId, filename, normMime, bytes, 5);
        p.setPhotoAssetId(stored.assetId(), Instant.now());
        PlayerEntity saved = playerRepo.save(p);
        auditService.record(orgId, actorUserId, "PLAYER_PHOTO_UPDATED", "PLAYER", playerId.toString(), null);
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public PublicFileAssetHelper.LoadedFileDto loadPhoto(UUID orgId, UUID playerId) {
        PlayerEntity p = findOwned(orgId, playerId);
        UUID assetId = resolveEffectivePhotoAssetId(orgId, p);
        if (assetId == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Player photo not uploaded.");
        }
        return fileAssetHelper.loadOwnedAsset(orgId, assetId);
    }

    private UUID resolveEffectivePhotoAssetId(UUID orgId, PlayerEntity p) {
        if (p.getPhotoAssetId() != null) {
            return p.getPhotoAssetId();
        }
        List<UUID> fallback = jdbcTemplate.queryForList("""
                SELECT v.file_asset_id
                FROM registration_custom_values v
                WHERE v.organization_id = ? AND v.player_id = ? AND v.file_asset_id IS NOT NULL
                  AND (LOWER(v.field_key) LIKE '%photo%' OR LOWER(v.field_label) LIKE '%photo%')
                ORDER BY v.created_at DESC
                LIMIT 1
                """, UUID.class, orgId, p.getId());
        return fallback.isEmpty() ? null : fallback.get(0);
    }

    @Transactional
    public PlayerDto updateVerificationStatus(
            UUID orgId, UUID playerId, UUID actorUserId, String targetStatus, String reason
    ) {
        PlayerEntity p = findOwned(orgId, playerId);
        String norm = targetStatus != null ? targetStatus.trim().toUpperCase(Locale.ROOT) : "";
        if (!"VERIFIED".equals(norm) && !"REJECTED".equals(norm) && !"PENDING".equals(norm)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported verification status: " + targetStatus);
        }
        if ("VERIFIED".equals(norm)) {
            if (p.getFullName() == null || p.getFullName().isBlank() || p.getGender() == null || p.getGender().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Full Name and Gender are required before verifying an athlete.");
            }
        }
        Instant now = Instant.now();
        p.setVerificationStatus(norm, now);
        PlayerEntity saved = playerRepo.saveAndFlush(p);
        String details = reason != null && !reason.isBlank()
                ? "{\"status\":\"" + norm + "\",\"reason\":\"" + sanitizeText(reason).replace("\"", "'") + "\"}"
                : "{\"status\":\"" + norm + "\"}";
        auditService.record(orgId, actorUserId, "PLAYER_" + norm, "PLAYER", playerId.toString(), details);
        return toDto(saved);
    }

    @Transactional
    public BulkPlayerActionResultDto bulkAction(UUID orgId, UUID actorUserId, BulkPlayerActionRequest req) {
        if (req == null || req.action() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bulk action is required (VERIFY or REJECT).");
        }
        String action = req.action().trim().toUpperCase(Locale.ROOT);
        if (!"VERIFY".equals(action) && !"REJECT".equals(action)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported bulk action: " + action);
        }
        String scope = req.scope() != null ? req.scope().trim().toUpperCase(Locale.ROOT) : "SELECTED";
        if (!"SELECTED".equals(scope) && !"ALL_PENDING".equals(scope)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported bulk scope: " + scope);
        }

        List<PlayerEntity> orgPlayers = playerRepo.findByOrganizationIdAndDeletedAtIsNullOrderByCreatedAtDesc(orgId);
        List<PlayerEntity> targets;
        if ("ALL_PENDING".equals(scope)) {
            targets = orgPlayers.stream()
                    .filter(p -> "PENDING".equalsIgnoreCase(p.getVerificationStatus()))
                    .toList();
        } else {
            if (req.playerIds() == null || req.playerIds().isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select at least one player.");
            }
            Set<UUID> wanted = new HashSet<>(req.playerIds());
            targets = orgPlayers.stream().filter(p -> wanted.contains(p.getId())).toList();
        }

        String targetStatus = "VERIFY".equals(action) ? "VERIFIED" : "REJECTED";
        Instant now = Instant.now();
        int succeeded = 0;
        int skipped = 0;
        int failed = 0;
        List<BulkPlayerFailureDto> failures = new ArrayList<>();

        for (PlayerEntity p : targets) {
            if (!"PENDING".equalsIgnoreCase(p.getVerificationStatus())) {
                skipped++;
                failures.add(new BulkPlayerFailureDto(
                        p.getId(), p.getPlayerCode(), p.getFullName(),
                        "Skipped: athlete is already " + p.getVerificationStatus() + " (only PENDING athletes can be bulk-processed)."
                ));
                continue;
            }
            if ("VERIFY".equals(action)) {
                String validationErr = validatePlayerRecordForVerification(p);
                if (validationErr != null) {
                    failed++;
                    failures.add(new BulkPlayerFailureDto(p.getId(), p.getPlayerCode(), p.getFullName(), validationErr));
                    continue;
                }
            }
            p.setVerificationStatus(targetStatus, now);
            playerRepo.save(p);
            succeeded++;
        }
        playerRepo.flush();

        String verb = "VERIFY".equals(action) ? "verified" : "rejected";
        String summary = String.format(
                "%d player(s) %s (%d processed, %d skipped, %d invalid/failed).",
                succeeded, verb, targets.size(), skipped, failed
        );
        auditService.record(orgId, actorUserId, "PLAYERS_BULK_" + targetStatus, "PLAYER", orgId.toString(),
                "{\"scope\":\"" + scope + "\",\"succeeded\":" + succeeded + ",\"skipped\":" + skipped + ",\"failed\":" + failed + "}");
        return new BulkPlayerActionResultDto(action, scope, targets.size(), succeeded, skipped, failed, failures, summary);
    }

    @Transactional
    public void deletePlayer(UUID orgId, UUID playerId, UUID actorUserId) {
        PlayerEntity p = findOwned(orgId, playerId);
        Integer activeRegs = jdbcTemplate.queryForObject("""
                SELECT COUNT(*) FROM registrations r
                JOIN registration_participants rp ON rp.registration_id = r.id
                WHERE rp.player_id = ? AND r.organization_id = ?
                  AND r.status IN ('APPROVED', 'RESERVED', 'PENDING', 'WAITLISTED', 'CHECKED_IN')
                """, Integer.class, playerId, orgId);
        if (activeRegs != null && activeRegs > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Cannot delete athlete while " + activeRegs + " active tournament registration(s) exist. Withdraw or reject tournament entries first.");
        }

        Integer activeMatches = jdbcTemplate.queryForObject("""
                SELECT COUNT(*) FROM match_participants mp
                JOIN matches m ON m.id = mp.match_id
                JOIN registration_participants rp ON rp.registration_id = mp.registration_id
                WHERE rp.player_id = ? AND m.organization_id = ?
                  AND m.status IN ('SCHEDULED', 'CALLED', 'WARMUP', 'IN_PROGRESS', 'LIVE')
                """, Integer.class, playerId, orgId);
        if (activeMatches != null && activeMatches > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Cannot delete athlete referenced by scheduled or live matches.");
        }

        Integer totalHistory = jdbcTemplate.queryForObject("""
                SELECT (
                    (SELECT COUNT(*) FROM registration_participants WHERE player_id = ?) +
                    (SELECT COUNT(*) FROM player_rating_history WHERE player_id = ?)
                )
                """, Integer.class, playerId, playerId);

        if (totalHistory == null || totalHistory == 0) {
            profileRepo.findByPlayerId(playerId).ifPresent(profileRepo::delete);
            playerRepo.delete(p);
        } else {
            p.markDeleted(Instant.now());
            playerRepo.saveAndFlush(p);
        }
        auditService.record(orgId, actorUserId, "PLAYER_DELETED", "PLAYER", playerId.toString(),
                "{\"code\":\"" + p.getPlayerCode() + "\"}");
    }

    private String validatePlayerRecordForVerification(PlayerEntity p) {
        if (p.getFullName() == null || p.getFullName().isBlank()) {
            return "Incomplete record: Full Name is required.";
        }
        if (p.getGender() == null || p.getGender().isBlank()) {
            return "Incomplete record: Gender is required.";
        }
        if ((p.getEmail() == null || p.getEmail().isBlank()) && (p.getPhone() == null || p.getPhone().isBlank())) {
            return "Incomplete record: at least an email or mobile number is required before verification.";
        }
        if (p.isMinor() && !consentRepo.existsByPlayerIdAndAcceptedTrue(p.getId())) {
            return "Minor athlete (U18) requires recorded guardian consent before verification.";
        }
        return null;
    }

    private PlayerEntity findOwned(UUID orgId, UUID playerId) {
        return playerRepo.findByIdAndOrganizationIdAndDeletedAtIsNull(playerId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Player not found."));
    }

    private PlayerDto toDto(PlayerEntity p) {
        var prof = profileRepo.findByPlayerId(p.getId()).orElse(null);
        boolean hasConsent = consentRepo.existsByPlayerIdAndAcceptedTrue(p.getId());
        UUID effectiveAssetId = resolveEffectivePhotoAssetId(p.getOrganizationId(), p);
        String photoUrl = effectiveAssetId != null
                ? "/api/v1/organizations/" + p.getOrganizationId() + "/players/" + p.getId() + "/photo?v=" + effectiveAssetId
                : null;
        return new PlayerDto(
                p.getId(), p.getOrganizationId(), p.getPlayerCode(), p.getFullName(),
                p.getEmail(), p.getPhone(), p.getGender(), p.getDateOfBirth(),
                p.getClubName(), p.getCity(), p.getCountry(), p.getVerificationStatus(),
                p.isMinor(), hasConsent, p.getGuardianName(), p.getGuardianPhone(),
                prof != null ? prof.getPlayingHand() : "RIGHT",
                prof != null ? prof.getBaiId() : null,
                prof != null ? prof.getRankingPoints() : 0,
                effectiveAssetId,
                photoUrl,
                p.getCustomAttributesJson()
        );
    }

    private record ParsedCsvRow(int rowNumber, String fullName, String email, String phone, String gender, String clubName, String status, String message) {}
}
