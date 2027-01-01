package com.tournamentos.publicportal;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tournamentos.payments.PaymentService;
import com.tournamentos.players.PlayerService;
import com.tournamentos.registrations.DynamicRegistrationFormService;
import com.tournamentos.registrations.RegistrationService;
import com.tournamentos.registrations.TournamentRegistrationRuleService;
import com.tournamentos.scoring.ScoringService;
import com.tournamentos.scoring.ScoringStreamService;
import com.tournamentos.shared.EmailDeliveryService;
import com.tournamentos.shared.PublicFileAssetHelper;
import com.tournamentos.shared.PublicLinkSupport;
import com.tournamentos.shared.QrCodeUtil;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class PublicTournamentService {

    private static final ObjectMapper CLUB_MAPPER = new ObjectMapper();
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$");
    private static final Pattern REPEATED_DIGIT_PATTERN = Pattern.compile("^(\\d)\\1+$");

    private final JdbcTemplate jdbcTemplate;
    private final PlayerService playerService;
    private final RegistrationService registrationService;
    private final DynamicRegistrationFormService dynamicFormService;
    private final TournamentRegistrationRuleService ruleService;
    private final PaymentService paymentService;
    private final PublicLinkSupport publicLinkSupport;
    private final PublicFileAssetHelper fileAssetHelper;
    private final ScoringStreamService scoringStreamService;
    private final EmailDeliveryService emailDeliveryService;
    private final Environment environment;

    public PublicTournamentService(
            JdbcTemplate jdbcTemplate,
            PlayerService playerService,
            RegistrationService registrationService,
            DynamicRegistrationFormService dynamicFormService,
            TournamentRegistrationRuleService ruleService,
            PaymentService paymentService,
            PublicLinkSupport publicLinkSupport,
            PublicFileAssetHelper fileAssetHelper,
            ScoringStreamService scoringStreamService,
            EmailDeliveryService emailDeliveryService,
            Environment environment
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.playerService = playerService;
        this.registrationService = registrationService;
        this.dynamicFormService = dynamicFormService;
        this.ruleService = ruleService;
        this.paymentService = paymentService;
        this.publicLinkSupport = publicLinkSupport;
        this.fileAssetHelper = fileAssetHelper;
        this.scoringStreamService = scoringStreamService;
        this.emailDeliveryService = emailDeliveryService;
        this.environment = environment;
    }

    public record PublicTournamentSummaryDto(
            String slug,
            String name,
            String organizationName,
            String level,
            String venueName,
            String city,
            LocalDate startDate,
            LocalDate endDate,
            String status,
            String sportCode,
            String tournamentType,
            String description,
            List<String> categoryNames,
            int categoryCount,
            long registeredCount,
            boolean showParticipantCount,
            boolean registrationOpen,
            long liveMatchCount,
            List<String> winnersSummary
    ) {
        public PublicTournamentSummaryDto(
                String slug,
                String name,
                String organizationName,
                String level,
                String venueName,
                String city,
                LocalDate startDate,
                LocalDate endDate,
                String status
        ) {
            this(slug, name, organizationName, level, venueName, city, startDate, endDate, status,
                    "BADMINTON", "OPEN", null, List.of(), 0, 0L, true,
                    "REGISTRATION_OPEN".equals(status) || "PUBLISHED".equals(status), 0L, List.of());
        }
    }

    public record PublicCategoryDto(
            UUID id,
            String code,
            String name,
            String discipline,
            String matchFormat,
            String ageGroup,
            String subcategory,
            String eligibilityRulesJson,
            String customFieldsJson,
            String drawFormat,
            long entryFeeMinor,
            String currency,
            int maxEntries,
            long registeredCount
    ) {}

    public record PublicTournamentDetailDto(
            String slug,
            String name,
            String description,
            String organizationName,
            String level,
            String venueName,
            String city,
            String country,
            String timezone,
            LocalDate startDate,
            LocalDate endDate,
            String status,
            String customFieldsJson,
            String duplicateRule,
            Instant registrationOpensAt,
            Instant registrationClosesAt,
            List<PublicCategoryDto> categories,
            List<DynamicRegistrationFormService.FormFieldDto> formFields,
            TournamentRegistrationRuleService.UniqueIdentityRuleConfig uniqueIdentityRule,
            TournamentRegistrationRuleService.CategoryLimitRuleConfig categoryLimitRule,
            String ruleSummaryText,
            boolean checkInEnabled,
            List<String> clubOptions
    ) {
        public PublicTournamentDetailDto(
                String slug, String name, String description, String organizationName, String level,
                String venueName, String city, String country, String timezone, LocalDate startDate,
                LocalDate endDate, String status, String customFieldsJson, String duplicateRule,
                Instant registrationOpensAt, Instant registrationClosesAt, List<PublicCategoryDto> categories,
                List<DynamicRegistrationFormService.FormFieldDto> formFields,
                TournamentRegistrationRuleService.UniqueIdentityRuleConfig uniqueIdentityRule,
                TournamentRegistrationRuleService.CategoryLimitRuleConfig categoryLimitRule,
                String ruleSummaryText
        ) {
            this(slug, name, description, organizationName, level, venueName, city, country, timezone,
                    startDate, endDate, status, customFieldsJson, duplicateRule, registrationOpensAt,
                    registrationClosesAt, categories, formFields, uniqueIdentityRule, categoryLimitRule,
                    ruleSummaryText, true, List.of());
        }

        public PublicTournamentDetailDto(
                String slug, String name, String description, String organizationName, String level,
                String venueName, String city, String country, String timezone, LocalDate startDate,
                LocalDate endDate, String status, String customFieldsJson, String duplicateRule,
                Instant registrationOpensAt, Instant registrationClosesAt, List<PublicCategoryDto> categories,
                List<DynamicRegistrationFormService.FormFieldDto> formFields,
                TournamentRegistrationRuleService.UniqueIdentityRuleConfig uniqueIdentityRule,
                TournamentRegistrationRuleService.CategoryLimitRuleConfig categoryLimitRule,
                String ruleSummaryText,
                boolean checkInEnabled
        ) {
            this(slug, name, description, organizationName, level, venueName, city, country, timezone,
                    startDate, endDate, status, customFieldsJson, duplicateRule, registrationOpensAt,
                    registrationClosesAt, categories, formFields, uniqueIdentityRule, categoryLimitRule,
                    ruleSummaryText, checkInEnabled, List.of());
        }
    }

    public record PublicMatchDto(
            UUID matchId,
            String matchCode,
            String categoryCode,
            String categoryName,
            int roundNumber,
            String roundName,
            String player1Name,
            String player2Name,
            String status,
            String scoreSummary,
            String courtName,
            Instant scheduledStart
    ) {}

    public record PublicStandingDto(
            String categoryCode,
            String categoryName,
            int rankPosition,
            String awardLabel,
            String participantName,
            int matchesWon,
            int matchesLost
    ) {}

    public record PublicLiveMatchDto(
            UUID matchId,
            String matchCode,
            String categoryName,
            String discipline,
            boolean doubles,
            String roundName,
            String courtName,
            String player1Name,
            String player2Name,
            String winnerName,
            int currentGame,
            int side1Points,
            int side2Points,
            int servingSide,
            int shuttlesUsed,
            String scoreSummary,
            String status,
            List<ScoringService.GameScoreDto> games,
            List<ScoringService.PlayerAvatarDto> side1Players,
            List<ScoringService.PlayerAvatarDto> side2Players
    ) {}

    public record PublicRegistrationRequest(
            UUID categoryId,
            String fullName,
            String email,
            String phone,
            String gender,
            LocalDate dateOfBirth,
            String clubName,
            String guardianName,
            String guardianPhone,
            String partnerFullName,
            String partnerEmail,
            String partnerPhone,
            String partnerGender,
            LocalDate partnerDateOfBirth,
            String couponCode,
            List<DynamicRegistrationFormService.CustomValueInput> customValues,
            Boolean partnerWanted,
            String partnerNotes,
            String teamName,
            List<DynamicRegistrationFormService.CustomValueInput> partnerCustomValues,
            String partnerClubName
    ) {
        public PublicRegistrationRequest(
                UUID categoryId, String fullName, String email, String phone, String gender, LocalDate dateOfBirth,
                String clubName, String guardianName, String guardianPhone, String partnerFullName,
                String partnerEmail, String partnerGender
        ) {
            this(categoryId, fullName, email, phone, gender, dateOfBirth, clubName, guardianName, guardianPhone,
                    partnerFullName, partnerEmail, null, partnerGender, null, null, null, null, null, null, null, null);
        }

        public PublicRegistrationRequest(
                UUID categoryId, String fullName, String email, String phone, String gender, LocalDate dateOfBirth,
                String clubName, String guardianName, String guardianPhone, String partnerFullName,
                String partnerEmail, String partnerPhone, String partnerGender, LocalDate partnerDateOfBirth,
                String couponCode, List<DynamicRegistrationFormService.CustomValueInput> customValues,
                Boolean partnerWanted, String partnerNotes
        ) {
            this(categoryId, fullName, email, phone, gender, dateOfBirth, clubName, guardianName, guardianPhone,
                    partnerFullName, partnerEmail, partnerPhone, partnerGender, partnerDateOfBirth, couponCode,
                    customValues, partnerWanted, partnerNotes, null, null, null);
        }

        public PublicRegistrationRequest(
                UUID categoryId, String fullName, String email, String phone, String gender, LocalDate dateOfBirth,
                String clubName, String guardianName, String guardianPhone, String partnerFullName,
                String partnerEmail, String partnerPhone, String partnerGender, LocalDate partnerDateOfBirth,
                String couponCode, List<DynamicRegistrationFormService.CustomValueInput> customValues,
                Boolean partnerWanted, String partnerNotes, String teamName
        ) {
            this(categoryId, fullName, email, phone, gender, dateOfBirth, clubName, guardianName, guardianPhone,
                    partnerFullName, partnerEmail, partnerPhone, partnerGender, partnerDateOfBirth, couponCode,
                    customValues, partnerWanted, partnerNotes, teamName, null, null);
        }

        public PublicRegistrationRequest(
                UUID categoryId, String fullName, String email, String phone, String gender, LocalDate dateOfBirth,
                String clubName, String guardianName, String guardianPhone, String partnerFullName,
                String partnerEmail, String partnerPhone, String partnerGender, LocalDate partnerDateOfBirth,
                String couponCode, List<DynamicRegistrationFormService.CustomValueInput> customValues,
                Boolean partnerWanted, String partnerNotes, String teamName,
                List<DynamicRegistrationFormService.CustomValueInput> partnerCustomValues
        ) {
            this(categoryId, fullName, email, phone, gender, dateOfBirth, clubName, guardianName, guardianPhone,
                    partnerFullName, partnerEmail, partnerPhone, partnerGender, partnerDateOfBirth, couponCode,
                    customValues, partnerWanted, partnerNotes, teamName, partnerCustomValues, null);
        }
    }

    public record CategoryPartnerEntryRequest(
            UUID categoryId,
            String partnerFullName,
            String partnerEmail,
            String partnerPhone,
            String partnerGender,
            LocalDate partnerDateOfBirth,
            Boolean partnerWanted,
            String partnerNotes,
            String teamName,
            List<DynamicRegistrationFormService.CustomValueInput> customValues,
            List<DynamicRegistrationFormService.CustomValueInput> partnerCustomValues,
            String partnerClubName
    ) {
        public CategoryPartnerEntryRequest(
                UUID categoryId,
                String partnerFullName,
                String partnerEmail,
                String partnerPhone,
                String partnerGender,
                LocalDate partnerDateOfBirth,
                Boolean partnerWanted,
                String partnerNotes,
                String teamName,
                List<DynamicRegistrationFormService.CustomValueInput> customValues
        ) {
            this(categoryId, partnerFullName, partnerEmail, partnerPhone, partnerGender, partnerDateOfBirth,
                    partnerWanted, partnerNotes, teamName, customValues, null, null);
        }

        public CategoryPartnerEntryRequest(
                UUID categoryId,
                String partnerFullName,
                String partnerEmail,
                String partnerPhone,
                String partnerGender,
                LocalDate partnerDateOfBirth,
                Boolean partnerWanted,
                String partnerNotes,
                String teamName,
                List<DynamicRegistrationFormService.CustomValueInput> customValues,
                List<DynamicRegistrationFormService.CustomValueInput> partnerCustomValues
        ) {
            this(categoryId, partnerFullName, partnerEmail, partnerPhone, partnerGender, partnerDateOfBirth,
                    partnerWanted, partnerNotes, teamName, customValues, partnerCustomValues, null);
        }
    }

    public record MultiCategoryPublicRegistrationRequest(
            String fullName,
            String email,
            String phone,
            String gender,
            LocalDate dateOfBirth,
            String clubName,
            String guardianName,
            String guardianPhone,
            String couponCode,
            List<DynamicRegistrationFormService.CustomValueInput> customValues,
            List<CategoryPartnerEntryRequest> categoryEntries
    ) {}

    public record MultiCategoryRegistrationItem(
            UUID categoryId,
            String categoryName,
            String registrationCode,
            String status,
            String paymentStatus,
            UUID paymentOrderId,
            String gatewayOrderId,
            long amountMinor,
            String currency
    ) {}

    public record MultiCategoryRegistrationResponse(
            String primaryRegistrationCode,
            long totalAmountMinor,
            String currency,
            List<MultiCategoryRegistrationItem> registrations
    ) {}

    public record PublicRankingDto(
            UUID playerId,
            String playerName,
            String clubName,
            String city,
            String organizationName,
            int eloRating,
            int matchesPlayed,
            int matchesWon
    ) {}

    public record PublicRegistrationResponse(
            String registrationCode,
            String status,
            String paymentStatus,
            UUID paymentOrderId,
            String gatewayOrderId,
            long amountMinor,
            String currency
    ) {}

    public record PublicPortalLookupDto(
            String tournamentSlug,
            String tournamentName,
            String categoryName,
            String registrationCode,
            String participantName,
            String status,
            String paymentStatus,
            List<PublicMatchDto> matches,
            List<String> certificateCodes
    ) {}

    public record PlayerOtpRequestDto(String email) {}

    public record PlayerOtpRequestResponse(
            boolean sent,
            String maskedEmail,
            int expiresInSeconds,
            String devOtpPreview
    ) {}

    public record PlayerOtpVerifyDto(String email, String otp) {}

    public record PlayerOtpVerifyResponse(
            String portalToken,
            String email,
            Instant expiresAt
    ) {}

    public record PlayerHubProfileDto(
            String fullName,
            String email,
            String phone,
            String gender,
            LocalDate dateOfBirth,
            String clubName,
            String city,
            int eloRating,
            int matchesPlayed,
            int matchesWon
    ) {}

    public record PlayerHubRegistrationPlayerDto(
            UUID playerId,
            String fullName,
            String email,
            String phone,
            String gender,
            LocalDate dateOfBirth,
            String clubName
    ) {}

    public record PlayerHubRegistrationDto(
            UUID registrationId,
            String registrationCode,
            UUID organizationId,
            UUID tournamentId,
            String tournamentSlug,
            String tournamentName,
            String tournamentStatus,
            UUID categoryId,
            String categoryName,
            String matchFormat,
            String discipline,
            String status,
            String paymentStatus,
            boolean isPrimaryRegistrant,
            boolean partnerWanted,
            String partnerNotes,
            boolean playerSelfEditEnabled,
            Instant editDeadline,
            boolean drawPublished,
            boolean canEdit,
            boolean canEditPartner,
            String editBlockedReason,
            Instant createdAt,
            PlayerHubRegistrationPlayerDto player,
            PlayerHubRegistrationPlayerDto partner,
            List<String> clubOptions,
            List<DynamicRegistrationFormService.FormFieldDto> formFields,
            List<DynamicRegistrationFormService.CustomValueInput> customValues,
            List<DynamicRegistrationFormService.CustomValueInput> partnerCustomValues
    ) {}

    public record PlayerHubMatchHistoryDto(
            UUID matchId,
            String tournamentName,
            String tournamentSlug,
            String categoryName,
            String roundName,
            String player1Name,
            String player2Name,
            String scoreSummary,
            String status,
            String courtName,
            Instant scheduledStart,
            boolean won
    ) {}

    public record PlayerHubCertificateDto(
            UUID certificateId,
            String verificationCode,
            String tournamentName,
            String categoryName,
            String awardTitle,
            String recipientName,
            Instant issuedAt
    ) {}

    public record PlayerHubResponse(
            PlayerHubProfileDto profile,
            List<PlayerHubRegistrationDto> registrations,
            List<PlayerHubMatchHistoryDto> matches,
            List<PlayerHubCertificateDto> certificates
    ) {}

    public record PlayerSelfEditRequest(
            String fullName,
            String phone,
            String gender,
            LocalDate dateOfBirth,
            String clubName,
            Boolean partnerWanted,
            String partnerNotes,
            String partnerFullName,
            String partnerEmail,
            String partnerPhone,
            String partnerGender,
            LocalDate partnerDateOfBirth,
            String partnerClubName,
            List<DynamicRegistrationFormService.CustomValueInput> customValues,
            List<DynamicRegistrationFormService.CustomValueInput> partnerCustomValues
    ) {}

    public record TokenizedRegistrationPortalDto(
            boolean accessible,
            String blockCode,
            String blockMessage,
            Instant startsAt,
            Instant expiresAt,
            Instant closesAt,
            PublicTournamentDetailDto tournament
    ) {}

    public record TokenizedLiveScoringDto(
            boolean accessible,
            String blockCode,
            String blockMessage,
            Instant startsAt,
            Instant expiresAt,
            PublicTournamentSummaryDto tournament,
            List<PublicLiveMatchDto> liveMatches,
            List<PublicMatchDto> matches
    ) {}

    @Transactional(readOnly = true)
    public List<PublicTournamentSummaryDto> listPublishedTournaments() {
        return listPublishedTournaments(null, null, null, false);
    }

    @Transactional(readOnly = true)
    public List<PublicTournamentSummaryDto> listPublishedTournaments(String q, String city, String level, boolean freeOnly) {
        String qNorm = q == null ? "" : q.trim().toLowerCase();
        String cityNorm = city == null ? "" : city.trim().toLowerCase();
        String levelNorm = level == null ? "" : level.trim().toUpperCase();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT t.id, t.slug, t.name, o.name AS org_name, t.level, t.tournament_type, t.description,
                       t.venue_name, t.city, t.start_date, t.end_date, t.status,
                       t.registration_opens_at, t.registration_closes_at, t.wizard_preferences_json,
                       (SELECT COUNT(*) FROM registrations r WHERE r.tournament_id = t.id AND r.status IN ('APPROVED', 'RESERVED')) AS reg_count,
                       (SELECT COUNT(*) FROM matches m WHERE m.tournament_id = t.id AND m.status IN ('IN_PROGRESS', 'WARMUP', 'CALLED', 'LIVE')) AS live_count
                FROM tournaments t
                JOIN organizations o ON o.id = t.organization_id
                WHERE t.is_public = TRUE AND t.status NOT IN ('DRAFT', 'CANCELLED', 'ARCHIVED', 'EXPIRED')
                  AND (? = '' OR LOWER(t.name) LIKE '%' || ? || '%' OR LOWER(COALESCE(t.venue_name, '')) LIKE '%' || ? || '%' OR LOWER(o.name) LIKE '%' || ? || '%')
                  AND (? = '' OR LOWER(COALESCE(t.city, '')) LIKE '%' || ? || '%')
                  AND (? = '' OR UPPER(t.level) = ?)
                  AND (? = FALSE OR EXISTS (
                      SELECT 1 FROM tournament_categories c WHERE c.tournament_id = t.id AND c.status = 'ACTIVE' AND c.entry_fee_minor = 0
                  ))
                ORDER BY
                  CASE WHEN t.status = 'IN_PROGRESS' THEN 0
                       WHEN t.status = 'REGISTRATION_OPEN' THEN 1
                       WHEN t.status IN ('PUBLISHED', 'CHECK_IN_OPEN', 'DRAW_PUBLISHED', 'SCHEDULED', 'REGISTRATION_CLOSED') THEN 2
                       ELSE 3 END,
                  t.start_date ASC NULLS LAST,
                  t.created_at DESC
                """, qNorm, qNorm, qNorm, qNorm, cityNorm, cityNorm, levelNorm, levelNorm, freeOnly);

        if (rows.isEmpty()) {
            return List.of();
        }

        List<UUID> tournamentIds = rows.stream().map(r -> (UUID) r.get("id")).toList();
        Map<UUID, List<String>> categoriesByTournament = new HashMap<>();
        jdbcTemplate.query("""
                SELECT c.tournament_id, c.name
                FROM tournament_categories c
                WHERE c.tournament_id = ANY(?) AND c.status = 'ACTIVE'
                ORDER BY c.sort_order ASC, c.name ASC
                """, rs -> {
            categoriesByTournament
                    .computeIfAbsent(rs.getObject("tournament_id", UUID.class), k -> new ArrayList<>())
                    .add(rs.getString("name"));
        }, (Object) tournamentIds.toArray(new UUID[0]));

        Map<UUID, List<String>> winnersByTournament = new HashMap<>();
        jdbcTemplate.query("""
                SELECT s.tournament_id, c.name AS cat_name, s.participant_name
                FROM standings s
                JOIN tournament_categories c ON c.id = s.category_id
                WHERE s.tournament_id = ANY(?) AND s.rank_position = 1
                ORDER BY c.sort_order ASC, s.rank_position ASC
                """, rs -> {
            winnersByTournament
                    .computeIfAbsent(rs.getObject("tournament_id", UUID.class), k -> new ArrayList<>())
                    .add(rs.getString("cat_name") + ": " + rs.getString("participant_name"));
        }, (Object) tournamentIds.toArray(new UUID[0]));

        Instant now = Instant.now();
        return rows.stream().map(r -> {
            UUID tid = (UUID) r.get("id");
            String status = String.valueOf(r.get("status"));
            Instant opensAt = toInstant(r.get("registration_opens_at"));
            Instant closesAt = toInstant(r.get("registration_closes_at"));
            boolean regOpen = ("REGISTRATION_OPEN".equals(status) || "PUBLISHED".equals(status))
                    && (opensAt == null || !now.isBefore(opensAt))
                    && (closesAt == null || !now.isAfter(closesAt));
            String prefs = (String) r.get("wizard_preferences_json");
            boolean showCount = prefs == null || !prefs.contains("\"showParticipantCount\":false");
            long regCount = r.get("reg_count") instanceof Number n ? n.longValue() : 0L;
            long liveCount = r.get("live_count") instanceof Number n ? n.longValue() : 0L;
            List<String> cats = categoriesByTournament.getOrDefault(tid, List.of());
            List<String> winners = "COMPLETED".equals(status)
                    ? winnersByTournament.getOrDefault(tid, List.of()).stream().limit(3).toList()
                    : List.of();
            return new PublicTournamentSummaryDto(
                    (String) r.get("slug"),
                    (String) r.get("name"),
                    (String) r.get("org_name"),
                    (String) r.get("level"),
                    (String) r.get("venue_name"),
                    (String) r.get("city"),
                    toLocalDate(r.get("start_date")),
                    toLocalDate(r.get("end_date")),
                    status,
                    "BADMINTON",
                    r.get("tournament_type") != null ? String.valueOf(r.get("tournament_type")) : "OPEN",
                    (String) r.get("description"),
                    cats.stream().limit(6).toList(),
                    cats.size(),
                    showCount ? regCount : 0L,
                    showCount,
                    regOpen,
                    liveCount,
                    winners
            );
        }).toList();
    }

    @Transactional(readOnly = true)
    public List<PublicRankingDto> getPublicRankings(String q, String city) {
        String qNorm = q == null ? "" : q.trim().toLowerCase();
        String cityNorm = city == null ? "" : city.trim().toLowerCase();
        return jdbcTemplate.query("""
                SELECT p.id, p.full_name, p.club_name, p.city, o.name AS org_name,
                       p.elo_rating, p.matches_played, p.matches_won
                FROM players p
                JOIN organizations o ON o.id = p.organization_id
                WHERE p.deleted_at IS NULL AND (p.matches_played > 0 OR p.elo_rating <> 1200)
                  AND (? = '' OR LOWER(p.full_name) LIKE '%' || ? || '%' OR LOWER(COALESCE(p.club_name, '')) LIKE '%' || ? || '%')
                  AND (? = '' OR LOWER(COALESCE(p.city, '')) LIKE '%' || ? || '%')
                ORDER BY p.elo_rating DESC, p.matches_won DESC, p.full_name ASC
                LIMIT 100
                """, (rs, idx) -> new PublicRankingDto(
                rs.getObject("id", UUID.class),
                rs.getString("full_name"),
                rs.getString("club_name"),
                rs.getString("city"),
                rs.getString("org_name"),
                rs.getInt("elo_rating"),
                rs.getInt("matches_played"),
                rs.getInt("matches_won")
        ), qNorm, qNorm, qNorm, cityNorm, cityNorm);
    }

    @Transactional(readOnly = true)
    public PublicTournamentDetailDto getPublicTournament(String slug) {
        Map<String, Object> t = requirePublishedTournament(slug);
        return buildTournamentDetailDto(t);
    }

    @Transactional(readOnly = true)
    public List<PublicMatchDto> getPublishedDraws(String slug) {
        Map<String, Object> t = requirePublishedTournament(slug);
        UUID tid = (UUID) t.get("id");
        return loadMatches(tid, true, false);
    }

    @Transactional(readOnly = true)
    public List<PublicMatchDto> getPublishedSchedule(String slug) {
        Map<String, Object> t = requirePublishedTournament(slug);
        UUID tid = (UUID) t.get("id");
        return loadMatches(tid, false, true);
    }

    @Transactional(readOnly = true)
    public List<PublicLiveMatchDto> getLiveScores(String slug) {
        Map<String, Object> t = requirePublishedTournament(slug);
        UUID tid = (UUID) t.get("id");
        return loadLiveScores(tid);
    }

    @Transactional(readOnly = true)
    public List<PublicStandingDto> getPublicResults(String slug) {
        Map<String, Object> t = requirePublishedTournament(slug);
        UUID tid = (UUID) t.get("id");
        return jdbcTemplate.query("""
                SELECT c.code, c.name, s.rank_position, s.award_label, s.participant_name, s.matches_won, s.matches_lost
                FROM standings s
                JOIN tournament_categories c ON c.id = s.category_id
                WHERE s.tournament_id = ?
                ORDER BY c.sort_order ASC, s.rank_position ASC
                """, (rs, idx) -> new PublicStandingDto(
                rs.getString("code"), rs.getString("name"), rs.getInt("rank_position"),
                rs.getString("award_label"), rs.getString("participant_name"),
                rs.getInt("matches_won"), rs.getInt("matches_lost")
        ), tid);
    }

    @Transactional
    public PublicFileAssetHelper.UploadedAssetDto uploadSlugRegistrationFile(
            String slug,
            Integer maxFileMb,
            String originalFilename,
            String mimeType,
            byte[] content
    ) {
        Map<String, Object> t = requirePublishedTournament(slug);
        requireRegistrationOpenWindow(t);
        UUID orgId = (UUID) t.get("organization_id");
        UUID tid = (UUID) t.get("id");
        return fileAssetHelper.storeUpload(orgId, "PUBLIC_REG_FILE", tid,
                originalFilename, mimeType, content, maxFileMb);
    }

    @Transactional(readOnly = true)
    public TournamentRegistrationRuleService.EligibilityPreCheckResponse checkSlugRegistrationEligibility(
            String slug,
            TournamentRegistrationRuleService.EligibilityPreCheckRequest req
    ) {
        Map<String, Object> t = requirePublishedTournament(slug);
        UUID orgId = (UUID) t.get("organization_id");
        UUID tid = (UUID) t.get("id");
        return ruleService.evaluatePublicEligibility(orgId, tid, req);
    }

    @Transactional(readOnly = true)
    public TournamentRegistrationRuleService.EligibilityPreCheckResponse checkTokenizedRegistrationEligibility(
            String token,
            TournamentRegistrationRuleService.EligibilityPreCheckRequest req
    ) {
        var resolved = publicLinkSupport.resolvePublicToken(token, PublicLinkSupport.TYPE_REGISTRATION, false);
        if (!resolved.accessible() || resolved.tournamentId() == null) {
            throw new ResponseStatusException(HttpStatus.GONE, resolved.blockMessage());
        }
        return ruleService.evaluatePublicEligibility(resolved.organizationId(), resolved.tournamentId(), req);
    }

    @Transactional
    public PublicRegistrationResponse registerPublicPlayer(String slug, PublicRegistrationRequest req) {
        Map<String, Object> t = requirePublishedTournament(slug);
        requireRegistrationOpenWindow(t);
        return performPublicRegistration(t, req);
    }

    @Transactional
    public MultiCategoryRegistrationResponse registerMultiCategoryPublicPlayer(String slug, MultiCategoryPublicRegistrationRequest req) {
        Map<String, Object> t = requirePublishedTournament(slug);
        requireRegistrationOpenWindow(t);
        return performMultiCategoryPublicRegistration(t, req);
    }

    @Transactional
    public TokenizedRegistrationPortalDto getTokenizedRegistrationPortal(String token) {
        var resolved = publicLinkSupport.resolvePublicToken(token, PublicLinkSupport.TYPE_REGISTRATION, true);
        if (resolved.tournamentId() == null) {
            return new TokenizedRegistrationPortalDto(false, resolved.blockCode(), resolved.blockMessage(),
                    resolved.startsAt(), resolved.expiresAt(), resolved.closesAt(), null);
        }

        Map<String, Object> t = findTournamentMapById(resolved.tournamentId());
        if (t == null) {
            return new TokenizedRegistrationPortalDto(false, "NOT_FOUND", "Tournament not found.",
                    resolved.startsAt(), resolved.expiresAt(), resolved.closesAt(), null);
        }

        PublicTournamentDetailDto detail = buildTournamentDetailDto(t);
        if (!resolved.accessible()) {
            return new TokenizedRegistrationPortalDto(false, resolved.blockCode(), resolved.blockMessage(),
                    resolved.startsAt(), resolved.expiresAt(), resolved.closesAt(), detail);
        }

        String regBlock = checkRegistrationOpenBlockReason(t);
        if (regBlock != null) {
            return new TokenizedRegistrationPortalDto(false, "REGISTRATION_CLOSED", regBlock,
                    resolved.startsAt(), resolved.expiresAt(), resolved.closesAt(), detail);
        }

        return new TokenizedRegistrationPortalDto(true, null, null,
                resolved.startsAt(), resolved.expiresAt(), resolved.closesAt(), detail);
    }

    @Transactional
    public PublicFileAssetHelper.UploadedAssetDto uploadTokenizedRegistrationFile(
            String token,
            Integer maxFileMb,
            String originalFilename,
            String mimeType,
            byte[] content
    ) {
        var resolved = publicLinkSupport.resolvePublicToken(token, PublicLinkSupport.TYPE_REGISTRATION, false);
        if (!resolved.accessible()) {
            throw new ResponseStatusException(HttpStatus.GONE, resolved.blockMessage());
        }
        Map<String, Object> t = findTournamentMapById(resolved.tournamentId());
        if (t == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found.");
        }
        requireRegistrationOpenWindow(t);
        return fileAssetHelper.storeUpload(resolved.organizationId(), "PUBLIC_REG_FILE", resolved.tournamentId(),
                originalFilename, mimeType, content, maxFileMb);
    }

    @Transactional
    public PublicRegistrationResponse submitTokenizedRegistration(String token, PublicRegistrationRequest req) {
        var resolved = publicLinkSupport.resolvePublicToken(token, PublicLinkSupport.TYPE_REGISTRATION, false);
        if (!resolved.accessible()) {
            throw new ResponseStatusException(HttpStatus.GONE, resolved.blockMessage());
        }
        Map<String, Object> t = findTournamentMapById(resolved.tournamentId());
        if (t == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found.");
        }
        requireRegistrationOpenWindow(t);
        return performPublicRegistration(t, req);
    }

    @Transactional
    public MultiCategoryRegistrationResponse submitTokenizedMultiCategoryRegistration(String token, MultiCategoryPublicRegistrationRequest req) {
        var resolved = publicLinkSupport.resolvePublicToken(token, PublicLinkSupport.TYPE_REGISTRATION, false);
        if (!resolved.accessible()) {
            throw new ResponseStatusException(HttpStatus.GONE, resolved.blockMessage());
        }
        Map<String, Object> t = findTournamentMapById(resolved.tournamentId());
        if (t == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found.");
        }
        requireRegistrationOpenWindow(t);
        return performMultiCategoryPublicRegistration(t, req);
    }

    @Transactional
    public PaymentService.PaymentOrderDto confirmTokenizedCheckout(String token, UUID orderId, PaymentService.VerifyPaymentRequest req) {
        var resolved = publicLinkSupport.resolvePublicToken(token, PublicLinkSupport.TYPE_REGISTRATION, false);
        if (!resolved.accessible()) {
            throw new ResponseStatusException(HttpStatus.GONE, resolved.blockMessage());
        }
        return paymentService.verifyCheckout(resolved.organizationId(), orderId, null, req);
    }

    @Transactional
    public TokenizedLiveScoringDto getTokenizedLiveScoring(String token) {
        var resolved = publicLinkSupport.resolvePublicToken(token, PublicLinkSupport.TYPE_LIVE_SCORING, true);
        if (!resolved.accessible() || resolved.tournamentId() == null) {
            return new TokenizedLiveScoringDto(false, resolved.blockCode(), resolved.blockMessage(),
                    resolved.startsAt(), resolved.expiresAt(), null, List.of(), List.of());
        }

        Map<String, Object> t = findTournamentMapById(resolved.tournamentId());
        if (t == null) {
            return new TokenizedLiveScoringDto(false, "NOT_FOUND", "Tournament not found.",
                    resolved.startsAt(), resolved.expiresAt(), null, List.of(), List.of());
        }
        String tStatus = String.valueOf(t.get("status"));
        if ("CANCELLED".equals(tStatus) || "ARCHIVED".equals(tStatus)) {
            return new TokenizedLiveScoringDto(false, "UNAVAILABLE", "This tournament scoreboard is no longer active.",
                    resolved.startsAt(), resolved.expiresAt(), null, List.of(), List.of());
        }

        PublicTournamentSummaryDto summary = new PublicTournamentSummaryDto(
                (String) t.get("slug"),
                (String) t.get("name"),
                (String) t.get("org_name"),
                (String) t.get("level"),
                (String) t.get("venue_name"),
                (String) t.get("city"),
                toLocalDate(t.get("start_date")),
                toLocalDate(t.get("end_date")),
                tStatus
        );
        UUID tid = (UUID) t.get("id");
        List<PublicLiveMatchDto> liveMatches = loadLiveScores(tid);
        List<PublicMatchDto> matches = loadMatches(tid, false, false);
        return new TokenizedLiveScoringDto(true, null, null,
                resolved.startsAt(), resolved.expiresAt(), summary, liveMatches, matches);
    }

    public SseEmitter streamTokenizedLiveScoring(String token) {
        var resolved = publicLinkSupport.resolvePublicToken(token, PublicLinkSupport.TYPE_LIVE_SCORING, false);
        if (!resolved.accessible() || resolved.tournamentSlug() == null) {
            throw new ResponseStatusException(HttpStatus.GONE, resolved.blockMessage());
        }
        return scoringStreamService.subscribePublicStream(resolved.tournamentSlug());
    }

    public byte[] generatePublicLinkQrPng(String rawType, String token, String publicBaseUrl) {
        var resolved = publicLinkSupport.resolvePublicToken(token, rawType, false);
        if (!resolved.accessible()) {
            throw new ResponseStatusException(HttpStatus.GONE, resolved.blockMessage());
        }
        String base = sanitizeBaseUrl(publicBaseUrl);
        String route = PublicLinkSupport.TYPE_LIVE_SCORING.equalsIgnoreCase(rawType)
                ? "/p/live/" + resolved.token()
                : "/p/register/" + resolved.token();
        return QrCodeUtil.generatePng(base + route, 320);
    }

    @Transactional(readOnly = true)
    public byte[] generatePlayerPassQrPng(String registrationCode, String email) {
        PublicPortalLookupDto found = lookupPlayerPortal(registrationCode, email);
        return QrCodeUtil.generatePng(found.registrationCode(), 280);
    }

    @Transactional(readOnly = true)
    public byte[] generateTokenizedPassQrPng(String token, String registrationCode) {
        var resolved = publicLinkSupport.resolvePublicToken(token, PublicLinkSupport.TYPE_REGISTRATION, false);
        if (!resolved.accessible()) {
            throw new ResponseStatusException(HttpStatus.GONE, resolved.blockMessage());
        }
        if (registrationCode == null || registrationCode.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "code is required.");
        }
        Integer exists = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM registrations WHERE tournament_id = ? AND UPPER(registration_code) = UPPER(?)",
                Integer.class, resolved.tournamentId(), registrationCode.trim()
        );
        if (exists == null || exists == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Registration code not found.");
        }
        return QrCodeUtil.generatePng(registrationCode.trim().toUpperCase(), 280);
    }

    @Transactional
    public PaymentService.PaymentOrderDto confirmPublicCheckout(String slug, UUID orderId, PaymentService.VerifyPaymentRequest req) {
        Map<String, Object> t = requirePublishedTournament(slug);
        UUID orgId = (UUID) t.get("organization_id");
        return paymentService.verifyCheckout(orgId, orderId, null, req);
    }

    @Transactional(readOnly = true)
    public Map<String, String> getPublicSandboxSignature(String slug, UUID orderId, String gatewayPaymentId) {
        Map<String, Object> t = requirePublishedTournament(slug);
        UUID orgId = (UUID) t.get("organization_id");
        return paymentService.generateDevCheckoutSignature(orgId, orderId, gatewayPaymentId);
    }

    @Transactional(readOnly = true)
    public PublicPortalLookupDto lookupPlayerPortal(String registrationCode, String email) {
        if (registrationCode == null || registrationCode.isBlank() || email == null || email.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "registrationCode and email are required.");
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT r.id AS reg_id, r.registration_code, r.status, r.payment_status, r.tournament_id,
                       t.slug, t.name AS t_name, c.name AS cat_name, p.full_name
                FROM registrations r
                JOIN tournaments t ON t.id = r.tournament_id
                JOIN tournament_categories c ON c.id = r.category_id
                JOIN registration_participants rp ON rp.registration_id = r.id
                JOIN players p ON p.id = rp.player_id
                WHERE UPPER(r.registration_code) = UPPER(?) AND LOWER(p.email) = LOWER(?)
                LIMIT 1
                """, registrationCode.trim(), email.trim());
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No matching registration found for code and email.");
        }
        Map<String, Object> r = rows.get(0);
        UUID regId = (UUID) r.get("reg_id");
        UUID tid = (UUID) r.get("tournament_id");

        List<PublicMatchDto> matches = loadMatches(tid, false, false).stream()
                .filter(m -> matchContainsReg(m.matchId(), regId))
                .toList();

        List<String> certCodes = jdbcTemplate.queryForList(
                "SELECT verification_code FROM certificates WHERE registration_id = ? AND status = 'ISSUED' ORDER BY issued_at DESC",
                String.class, regId);

        return new PublicPortalLookupDto(
                (String) r.get("slug"), (String) r.get("t_name"), (String) r.get("cat_name"),
                (String) r.get("registration_code"), (String) r.get("full_name"),
                (String) r.get("status"), (String) r.get("payment_status"), matches, certCodes
        );
    }

    @Transactional
    public RegistrationService.WithdrawalRequestDto requestPublicWithdrawal(String registrationCode, String email, String reason) {
        if (registrationCode == null || registrationCode.isBlank() || email == null || email.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "registrationCode and email are required.");
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT r.id AS reg_id, r.organization_id, r.tournament_id
                FROM registrations r
                JOIN registration_participants rp ON rp.registration_id = r.id
                JOIN players p ON p.id = rp.player_id
                WHERE UPPER(r.registration_code) = UPPER(?) AND LOWER(p.email) = LOWER(?)
                LIMIT 1
                """, registrationCode.trim(), email.trim());
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No matching registration found for code and email.");
        }
        Map<String, Object> r = rows.get(0);
        return registrationService.submitWithdrawalRequest(
                (UUID) r.get("organization_id"),
                (UUID) r.get("tournament_id"),
                (UUID) r.get("reg_id"),
                reason
        );
    }

    private PublicRegistrationResponse performPublicRegistration(Map<String, Object> t, PublicRegistrationRequest req) {
        UUID orgId = (UUID) t.get("organization_id");
        UUID tid = (UUID) t.get("id");
        if (req == null || req.categoryId() == null || req.fullName() == null || req.fullName().isBlank()
                || req.email() == null || req.email().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "categoryId, fullName, and email are required.");
        }
        String validEmail = validateEmailFormat(req.email(), "Email Address");
        String validPhone = validateMobileFormat(req.phone(), "Mobile Number", false);
        String validPartnerEmail = null;
        String validPartnerPhone = null;
        if (req.partnerFullName() != null && !req.partnerFullName().isBlank() && !Boolean.TRUE.equals(req.partnerWanted())) {
            validPartnerEmail = validateEmailFormat(req.partnerEmail(), "Partner Email Address");
            validPartnerPhone = validateMobileFormat(req.partnerPhone(), "Partner Mobile Number", false);
        }

        UUID player1Id = findOrCreatePlayer(orgId, tid, req.fullName(), validEmail, validPhone, req.gender(),
                req.dateOfBirth(), req.clubName(), req.guardianName(), req.guardianPhone(), req.customValues());

        UUID partnerId = null;
        if (req.partnerFullName() != null && !req.partnerFullName().isBlank()) {
            String pClub = req.partnerClubName() != null && !req.partnerClubName().isBlank() ? req.partnerClubName() : req.clubName();
            partnerId = findOrCreatePlayer(orgId, tid, req.partnerFullName(), validPartnerEmail, validPartnerPhone,
                    req.partnerGender() != null ? req.partnerGender() : req.gender(), req.partnerDateOfBirth(),
                    pClub, null, null, req.partnerCustomValues());
        }

        var reg = registrationService.register(orgId, tid, null, new RegistrationService.CreateRegistrationRequest(
                req.categoryId(), player1Id, partnerId, true, req.couponCode(), req.customValues(),
                req.partnerWanted(), req.partnerNotes(), req.teamName(), req.partnerCustomValues()
        ));

        UUID paymentOrderId = null;
        String gatewayOrderId = null;
        if (reg.entryFeeMinor() > 0 && !"WAIVED_BY_COUPON".equals(reg.paymentStatus()) && !"NOT_REQUIRED".equals(reg.paymentStatus())) {
            var order = paymentService.createEntryFeeOrder(orgId, null, new PaymentService.CreateEntryFeeOrderRequest(
                    reg.id(), req.fullName().trim(), validEmail
            ));
            paymentOrderId = order.id();
            gatewayOrderId = order.gatewayOrderId();
        }
        emailDeliveryService.sendPlayerRegistrationConfirmationEmail(
                validEmail, req.fullName().trim(), String.valueOf(t.get("name")),
                reg.categoryName() + ": " + reg.registrationCode()
        );

        return new PublicRegistrationResponse(
                reg.registrationCode(), reg.status(), reg.paymentStatus(),
                paymentOrderId, gatewayOrderId, reg.entryFeeMinor(), reg.currency()
        );
    }

    private MultiCategoryRegistrationResponse performMultiCategoryPublicRegistration(
            Map<String, Object> t,
            MultiCategoryPublicRegistrationRequest req
    ) {
        UUID orgId = (UUID) t.get("organization_id");
        UUID tid = (UUID) t.get("id");
        if (req == null || req.fullName() == null || req.fullName().isBlank()
                || req.email() == null || req.email().isBlank()
                || req.categoryEntries() == null || req.categoryEntries().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "fullName, email, and at least one selected category entry are required.");
        }
        String validEmail = validateEmailFormat(req.email(), "Email Address");
        String validPhone = validateMobileFormat(req.phone(), "Mobile Number", false);

        UUID player1Id = findOrCreatePlayer(orgId, tid, req.fullName(), validEmail, validPhone, req.gender(),
                req.dateOfBirth(), req.clubName(), req.guardianName(), req.guardianPhone(), req.customValues());

        List<UUID> selectedCategoryIds = req.categoryEntries().stream()
                .map(CategoryPartnerEntryRequest::categoryId)
                .filter(java.util.Objects::nonNull)
                .distinct()
                .toList();
        ruleService.validateBatchCategorySelection(orgId, tid, player1Id, selectedCategoryIds, "Player", true);

        List<MultiCategoryRegistrationItem> items = new ArrayList<>();
        long totalFee = 0L;
        String currency = "INR";
        for (CategoryPartnerEntryRequest entry : req.categoryEntries()) {
            if (entry.categoryId() == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Each category entry requires categoryId.");
            }
            UUID partnerId = null;
            if (entry.partnerFullName() != null && !entry.partnerFullName().isBlank() && !Boolean.TRUE.equals(entry.partnerWanted())) {
                String pEmail = validateEmailFormat(entry.partnerEmail(), "Partner Email Address");
                String pPhone = validateMobileFormat(entry.partnerPhone(), "Partner Mobile Number", false);
                String pClub = entry.partnerClubName() != null && !entry.partnerClubName().isBlank() ? entry.partnerClubName() : req.clubName();
                partnerId = findOrCreatePlayer(orgId, tid, entry.partnerFullName(), pEmail, pPhone,
                        entry.partnerGender() != null ? entry.partnerGender() : req.gender(),
                        entry.partnerDateOfBirth(), pClub, null, null, entry.partnerCustomValues());
            }
            List<DynamicRegistrationFormService.CustomValueInput> mergedCustom = new ArrayList<>();
            if (req.customValues() != null) mergedCustom.addAll(req.customValues());
            if (entry.customValues() != null) mergedCustom.addAll(entry.customValues());

            var reg = registrationService.register(orgId, tid, null, new RegistrationService.CreateRegistrationRequest(
                    entry.categoryId(), player1Id, partnerId, true, req.couponCode(), mergedCustom,
                    entry.partnerWanted(), entry.partnerNotes(), entry.teamName(), entry.partnerCustomValues()
            ));

            UUID paymentOrderId = null;
            String gatewayOrderId = null;
            if (reg.entryFeeMinor() > 0 && !"WAIVED_BY_COUPON".equals(reg.paymentStatus()) && !"NOT_REQUIRED".equals(reg.paymentStatus())) {
                var order = paymentService.createEntryFeeOrder(orgId, null, new PaymentService.CreateEntryFeeOrderRequest(
                        reg.id(), req.fullName().trim(), validEmail
                ));
                paymentOrderId = order.id();
                gatewayOrderId = order.gatewayOrderId();
            }
            totalFee += reg.entryFeeMinor();
            currency = reg.currency();
            items.add(new MultiCategoryRegistrationItem(
                    reg.categoryId(), reg.categoryName(), reg.registrationCode(),
                    reg.status(), reg.paymentStatus(), paymentOrderId, gatewayOrderId,
                    reg.entryFeeMinor(), reg.currency()
            ));
        }

        String primaryCode = items.isEmpty() ? "" : items.get(0).registrationCode();
        if (!items.isEmpty()) {
            String summaryCodes = items.stream()
                    .map(i -> i.categoryName() + ": " + i.registrationCode())
                    .collect(java.util.stream.Collectors.joining(" | "));
            emailDeliveryService.sendPlayerRegistrationConfirmationEmail(
                    validEmail, req.fullName().trim(), String.valueOf(t.get("name")), summaryCodes
            );
        }
        return new MultiCategoryRegistrationResponse(primaryCode, totalFee, currency, items);
    }

    private PublicTournamentDetailDto buildTournamentDetailDto(Map<String, Object> t) {
        UUID orgId = (UUID) t.get("organization_id");
        UUID tid = (UUID) t.get("id");

        List<PublicCategoryDto> cats = jdbcTemplate.query("""
                SELECT c.id, c.code, c.name, c.discipline, c.match_format, c.age_group,
                       c.subcategory, c.eligibility_rules_json, c.custom_fields_json,
                       c.draw_format, c.entry_fee_minor, c.currency, c.max_entries,
                       (SELECT COUNT(*) FROM registrations r WHERE r.category_id = c.id AND r.status IN ('APPROVED', 'RESERVED')) AS reg_count
                FROM tournament_categories c
                WHERE c.tournament_id = ? AND c.status = 'ACTIVE'
                ORDER BY c.sort_order ASC, c.name ASC
                """, (rs, idx) -> new PublicCategoryDto(
                rs.getObject("id", UUID.class),
                rs.getString("code"),
                rs.getString("name"),
                rs.getString("discipline"),
                rs.getString("match_format"),
                rs.getString("age_group"),
                rs.getString("subcategory"),
                rs.getString("eligibility_rules_json"),
                rs.getString("custom_fields_json"),
                rs.getString("draw_format"),
                rs.getLong("entry_fee_minor"),
                rs.getString("currency"),
                rs.getInt("max_entries"),
                rs.getLong("reg_count")
        ), tid);

        List<DynamicRegistrationFormService.FormFieldDto> formFields = dynamicFormService.listFields(orgId, tid, null, false);
        var rulesOverview = ruleService.getOverview(orgId, tid);

        return new PublicTournamentDetailDto(
                (String) t.get("slug"),
                (String) t.get("name"),
                (String) t.get("description"),
                (String) t.get("org_name"),
                (String) t.get("level"),
                (String) t.get("venue_name"),
                (String) t.get("city"),
                (String) t.get("country"),
                (String) t.get("timezone"),
                toLocalDate(t.get("start_date")),
                toLocalDate(t.get("end_date")),
                (String) t.get("status"),
                (String) t.get("custom_fields_json"),
                t.get("duplicate_rule") != null ? String.valueOf(t.get("duplicate_rule")) : "PLAYER_CATEGORY",
                toInstant(t.get("registration_opens_at")),
                toInstant(t.get("registration_closes_at")),
                cats,
                formFields,
                rulesOverview.uniqueIdentityRule(),
                rulesOverview.categoryLimitRule(),
                rulesOverview.ruleSummaryText(),
                !Boolean.FALSE.equals(t.get("check_in_enabled")),
                parseClubOptions(t.get("club_options_json"))
        );
    }

    private List<String> parseClubOptions(Object raw) {
        if (raw == null) return List.of();
        String json = raw.toString();
        if (json.isBlank()) return List.of();
        try {
            List<String> list = CLUB_MAPPER.readValue(json, new TypeReference<>() {});
            return list == null ? List.of() : list.stream()
                    .filter(s -> s != null && !s.isBlank())
                    .map(String::trim)
                    .toList();
        } catch (Exception ignored) {
            return List.of();
        }
    }

    @Transactional(readOnly = true)
    public PublicFileAssetHelper.LoadedFileDto loadPublicPlayerPhoto(String slug, UUID playerId) {
        Map<String, Object> t = requirePublishedTournament(slug);
        UUID tid = (UUID) t.get("id");
        UUID orgId = (UUID) t.get("organization_id");
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT p.is_minor,
                       COALESCE(
                           p.photo_asset_id,
                           (SELECT v.file_asset_id
                            FROM registration_custom_values v
                            WHERE v.registration_id = rp.registration_id
                              AND (v.player_id IS NULL OR v.player_id = p.id)
                              AND v.file_asset_id IS NOT NULL
                              AND (LOWER(v.field_key) LIKE '%photo%' OR LOWER(v.field_label) LIKE '%photo%')
                            ORDER BY v.created_at DESC
                            LIMIT 1)
                       ) AS effective_photo_asset_id
                FROM registration_participants rp
                JOIN registrations r ON r.id = rp.registration_id
                JOIN players p ON p.id = rp.player_id
                WHERE r.tournament_id = ? AND p.id = ? AND rp.active_flag = TRUE
                LIMIT 1
                """, tid, playerId);
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Player not found in public tournament.");
        }
        Map<String, Object> row = rows.get(0);
        if (Boolean.TRUE.equals(row.get("is_minor"))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Minor athlete photograph is private.");
        }
        UUID assetId = (UUID) row.get("effective_photo_asset_id");
        if (assetId == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Player photo unavailable.");
        }
        return fileAssetHelper.loadOwnedAsset(orgId, assetId);
    }

    private List<PublicLiveMatchDto> loadLiveScores(UUID tid) {
        List<Map<String, Object>> tRows = jdbcTemplate.queryForList("SELECT slug FROM tournaments WHERE id = ?", tid);
        String slug = tRows.isEmpty() ? null : (String) tRows.get(0).get("slug");
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT ss.match_id, m.match_code, c.name AS cat_name, c.discipline, c.match_format, m.round_name,
                       m.winner_registration_id, ct.name AS court_name, ss.current_game, ss.serving_side,
                       ss.shuttles_used, ss.status, m.score_summary,
                       COALESCE(mg.side1_points, 0) AS s1_pts, COALESCE(mg.side2_points, 0) AS s2_pts
                FROM scoring_sessions ss
                JOIN matches m ON m.id = ss.match_id
                JOIN tournament_categories c ON c.id = m.category_id
                LEFT JOIN match_operations mo ON mo.match_id = m.id
                LEFT JOIN match_schedules ms ON ms.match_id = m.id AND ms.status <> 'CANCELLED'
                LEFT JOIN courts ct ON ct.id = COALESCE(mo.court_id, ms.court_id)
                LEFT JOIN match_games mg ON mg.match_id = ss.match_id AND mg.game_number = ss.current_game
                WHERE ss.tournament_id = ?
                ORDER BY CASE WHEN ss.status = 'IN_PROGRESS' THEN 0 ELSE 1 END, ss.updated_at DESC
                """, tid);

        Map<UUID, List<String>> names = loadParticipantNames(tid);
        Map<UUID, Map<Integer, List<ScoringService.PlayerAvatarDto>>> sidePlayers = loadPublicSidePlayers(tid, slug);
        Map<UUID, List<ScoringService.GameScoreDto>> gamesByMatch = new HashMap<>();
        jdbcTemplate.query("""
                SELECT mg.match_id, mg.game_number, mg.side1_points, mg.side2_points, mg.winner_slot
                FROM match_games mg
                JOIN matches m ON m.id = mg.match_id
                WHERE m.tournament_id = ?
                ORDER BY mg.game_number ASC
                """, rs -> {
            UUID mid = rs.getObject("match_id", UUID.class);
            Integer wSlot = rs.getObject("winner_slot") != null ? ((Number) rs.getObject("winner_slot")).intValue() : null;
            gamesByMatch.computeIfAbsent(mid, k -> new ArrayList<>())
                    .add(new ScoringService.GameScoreDto(rs.getInt("game_number"), rs.getInt("side1_points"), rs.getInt("side2_points"), wSlot));
        }, tid);

        Map<UUID, String> regNames = new HashMap<>();
        jdbcTemplate.query("""
                SELECT mp.registration_id, mp.display_name
                FROM match_participants mp
                JOIN matches m ON m.id = mp.match_id
                WHERE m.tournament_id = ? AND mp.registration_id IS NOT NULL
                """, rs -> {
            regNames.put(rs.getObject("registration_id", UUID.class), rs.getString("display_name"));
        }, tid);

        List<PublicLiveMatchDto> list = new ArrayList<>();
        for (Map<String, Object> r : rows) {
            UUID mid = (UUID) r.get("match_id");
            UUID winnerRegId = (UUID) r.get("winner_registration_id");
            List<String> ps = names.getOrDefault(mid, List.of("Player 1", "Player 2"));
            Map<Integer, List<ScoringService.PlayerAvatarDto>> sides = sidePlayers.getOrDefault(mid, Map.of());
            boolean doubles = "DOUBLES".equalsIgnoreCase(String.valueOf(r.get("match_format")));
            list.add(new PublicLiveMatchDto(
                    mid, (String) r.get("match_code"), (String) r.get("cat_name"), (String) r.get("discipline"), doubles,
                    (String) r.get("round_name"), (String) r.get("court_name"),
                    ps.size() >= 1 ? ps.get(0) : "Player 1", ps.size() >= 2 ? ps.get(1) : "Player 2",
                    winnerRegId != null ? regNames.get(winnerRegId) : null,
                    ((Number) r.get("current_game")).intValue(),
                    ((Number) r.get("s1_pts")).intValue(),
                    ((Number) r.get("s2_pts")).intValue(),
                    r.get("serving_side") != null ? ((Number) r.get("serving_side")).intValue() : 1,
                    r.get("shuttles_used") != null ? ((Number) r.get("shuttles_used")).intValue() : 0,
                    (String) r.get("score_summary"),
                    (String) r.get("status"),
                    gamesByMatch.getOrDefault(mid, List.of()),
                    sides.getOrDefault(1, List.of()),
                    sides.getOrDefault(2, List.of())
            ));
        }
        return list;
    }

    private Map<UUID, Map<Integer, List<ScoringService.PlayerAvatarDto>>> loadPublicSidePlayers(UUID tid, String slug) {
        Map<UUID, Map<Integer, List<ScoringService.PlayerAvatarDto>>> map = new HashMap<>();
        jdbcTemplate.query("""
                SELECT mp.match_id, mp.slot_number, mp.display_name,
                       p.id AS player_id, p.full_name AS player_name, p.is_minor,
                       COALESCE(
                           p.photo_asset_id,
                           (SELECT v.file_asset_id
                            FROM registration_custom_values v
                            WHERE v.registration_id = mp.registration_id
                              AND (v.player_id IS NULL OR v.player_id = p.id)
                              AND v.file_asset_id IS NOT NULL
                              AND (LOWER(v.field_key) LIKE '%photo%' OR LOWER(v.field_label) LIKE '%photo%')
                            ORDER BY v.created_at DESC
                            LIMIT 1)
                       ) AS effective_photo_asset_id
                FROM match_participants mp
                JOIN matches m ON m.id = mp.match_id
                LEFT JOIN registration_participants rp ON rp.registration_id = mp.registration_id AND rp.active_flag = TRUE
                LEFT JOIN players p ON p.id = rp.player_id
                WHERE m.tournament_id = ?
                ORDER BY mp.match_id, mp.slot_number ASC, rp.created_at ASC, rp.id ASC
                """, rs -> {
            UUID mid = rs.getObject("match_id", UUID.class);
            int slot = rs.getInt("slot_number");
            if (slot != 1 && slot != 2) return;
            UUID playerId = rs.getObject("player_id", UUID.class);
            String name = rs.getString("player_name");
            if (name == null || name.isBlank()) {
                name = rs.getString("display_name");
            }
            boolean isMinor = rs.getBoolean("is_minor");
            UUID assetId = rs.getObject("effective_photo_asset_id", UUID.class);
            String photoUrl = (!isMinor && slug != null && playerId != null && assetId != null)
                    ? "/api/v1/public/tournaments/" + slug + "/players/" + playerId + "/photo?v=" + assetId
                    : null;
            map.computeIfAbsent(mid, k -> new HashMap<>())
                    .computeIfAbsent(slot, k -> new ArrayList<>())
                    .add(new ScoringService.PlayerAvatarDto(playerId, name, photoUrl));
        }, tid);
        return map;
    }

    private UUID findOrCreatePlayer(
            UUID orgId, UUID tournamentId, String fullName, String email, String phone, String gender,
            LocalDate dob, String clubName, String guardianName, String guardianPhone,
            List<DynamicRegistrationFormService.CustomValueInput> customValues
    ) {
        UUID byConfiguredId = tournamentId != null
                ? ruleService.findPlayerIdByConfiguredIdentity(
                        orgId, tournamentId, fullName, email, phone, gender, dob, clubName, customValues)
                : null;
        if (byConfiguredId != null) {
            jdbcTemplate.update(
                    """
                    UPDATE players
                    SET club_name = COALESCE(NULLIF(?, ''), club_name),
                        date_of_birth = COALESCE(date_of_birth, ?),
                        gender = CASE WHEN (gender IS NULL OR gender = 'OPEN') AND NULLIF(?, '') IS NOT NULL THEN UPPER(?) ELSE gender END,
                        updated_at = NOW()
                    WHERE id = ? AND organization_id = ?
                    """,
                    clubName != null ? clubName.trim() : "",
                    dob,
                    gender != null ? gender.trim() : "",
                    gender != null ? gender.trim() : "",
                    byConfiguredId,
                    orgId
            );
            return byConfiguredId;
        }
        if (email != null && !email.isBlank()) {
            List<UUID> found = jdbcTemplate.queryForList(
                    "SELECT id FROM players WHERE organization_id = ? AND LOWER(email) = LOWER(?) LIMIT 1",
                    UUID.class, orgId, email.trim());
            if (!found.isEmpty()) {
                UUID existingId = found.get(0);
                jdbcTemplate.update(
                        """
                        UPDATE players
                        SET club_name = COALESCE(NULLIF(?, ''), club_name),
                            date_of_birth = COALESCE(date_of_birth, ?),
                            gender = CASE WHEN (gender IS NULL OR gender = 'OPEN') AND NULLIF(?, '') IS NOT NULL THEN UPPER(?) ELSE gender END,
                            updated_at = NOW()
                        WHERE id = ? AND organization_id = ?
                        """,
                        clubName != null ? clubName.trim() : "",
                        dob,
                        gender != null ? gender.trim() : "",
                        gender != null ? gender.trim() : "",
                        existingId,
                        orgId
                );
                return existingId;
            }
        }
        var created = playerService.create(orgId, null, new PlayerService.CreatePlayerRequest(
                fullName, email, phone, gender != null && !gender.isBlank() ? gender : "OPEN",
                dob, clubName, null, "India", guardianName, guardianPhone, email, "RIGHT", null, 0, true
        ));
        return created.id();
    }

    private boolean matchContainsReg(UUID matchId, UUID regId) {
        Integer cnt = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM match_participants WHERE match_id = ? AND registration_id = ?",
                Integer.class, matchId, regId);
        return cnt != null && cnt > 0;
    }

    private List<PublicMatchDto> loadMatches(UUID tournamentId, boolean publishedDrawsOnly, boolean publishedSchedOnly) {
        String drawJoin = publishedDrawsOnly ? "JOIN draws d ON d.category_id = m.category_id AND d.status = 'PUBLISHED'" : "";
        String schedJoin = publishedSchedOnly
                ? "JOIN match_schedules ms ON ms.match_id = m.id AND ms.status = 'PUBLISHED'"
                : "LEFT JOIN match_schedules ms ON ms.match_id = m.id AND ms.status = 'PUBLISHED'";

        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT m.id, m.match_code, c.code AS cat_code, c.name AS cat_name,
                       m.round_number, m.round_name, m.status, m.score_summary,
                       ct.name AS court_name, ms.scheduled_start
                FROM matches m
                JOIN tournament_categories c ON c.id = m.category_id
                """ + drawJoin + " " + schedJoin + """
                
                LEFT JOIN courts ct ON ct.id = ms.court_id
                WHERE m.tournament_id = ? AND m.is_bye = FALSE
                ORDER BY COALESCE(ms.scheduled_start, m.created_at) ASC, c.sort_order ASC, m.round_number ASC, m.match_order ASC
                """, tournamentId);

        Map<UUID, List<String>> names = loadParticipantNames(tournamentId);
        List<PublicMatchDto> list = new ArrayList<>();
        for (Map<String, Object> r : rows) {
            UUID mid = (UUID) r.get("id");
            List<String> ps = names.getOrDefault(mid, List.of("TBD", "TBD"));
            list.add(new PublicMatchDto(
                    mid, (String) r.get("match_code"), (String) r.get("cat_code"), (String) r.get("cat_name"),
                    ((Number) r.get("round_number")).intValue(), (String) r.get("round_name"),
                    ps.size() >= 1 ? ps.get(0) : "TBD", ps.size() >= 2 ? ps.get(1) : "TBD",
                    (String) r.get("status"), (String) r.get("score_summary"),
                    (String) r.get("court_name"),
                    toInstant(r.get("scheduled_start"))
            ));
        }
        return list;
    }

    private Map<UUID, List<String>> loadParticipantNames(UUID tournamentId) {
        Map<UUID, List<String>> names = new HashMap<>();
        jdbcTemplate.query("""
                SELECT mp.match_id, mp.display_name
                FROM match_participants mp
                JOIN matches m ON m.id = mp.match_id
                WHERE m.tournament_id = ?
                ORDER BY mp.slot_number ASC
                """, rs -> {
            names.computeIfAbsent(rs.getObject("match_id", UUID.class), k -> new ArrayList<>())
                    .add(rs.getString("display_name"));
        }, tournamentId);
        return names;
    }

    private Map<String, Object> requirePublishedTournament(String slug) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT t.id, t.organization_id, t.slug, t.name, t.description, o.name AS org_name,
                       t.level, t.venue_name, t.city, t.country, t.timezone, t.start_date, t.end_date, t.status,
                       t.custom_fields_json, t.duplicate_rule, t.registration_opens_at, t.registration_closes_at,
                       t.check_in_enabled, t.club_options_json
                FROM tournaments t
                JOIN organizations o ON o.id = t.organization_id
                WHERE t.slug = ? AND t.is_public = TRUE AND t.status NOT IN ('DRAFT', 'CANCELLED', 'ARCHIVED')
                """, slug);
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Published tournament not found.");
        }
        return rows.get(0);
    }

    private Map<String, Object> findTournamentMapById(UUID tournamentId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT t.id, t.organization_id, t.slug, t.name, t.description, o.name AS org_name,
                       t.level, t.venue_name, t.city, t.country, t.timezone, t.start_date, t.end_date, t.status,
                       t.custom_fields_json, t.duplicate_rule, t.registration_opens_at, t.registration_closes_at,
                       t.check_in_enabled, t.club_options_json
                FROM tournaments t
                JOIN organizations o ON o.id = t.organization_id
                WHERE t.id = ?
                """, tournamentId);
        return rows.isEmpty() ? null : rows.get(0);
    }

    private void requireRegistrationOpenWindow(Map<String, Object> t) {
        String reason = checkRegistrationOpenBlockReason(t);
        if (reason != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, reason);
        }
    }

    private String checkRegistrationOpenBlockReason(Map<String, Object> t) {
        String status = String.valueOf(t.get("status"));
        if (!"REGISTRATION_OPEN".equals(status) && !"PUBLISHED".equals(status)) {
            return "Player registration is currently closed (" + status + ").";
        }
        Instant now = Instant.now();
        Instant opensAt = toInstant(t.get("registration_opens_at"));
        Instant closesAt = toInstant(t.get("registration_closes_at"));
        if (opensAt != null && now.isBefore(opensAt)) {
            return "Player registration opens at " + opensAt + ".";
        }
        if (closesAt != null && now.isAfter(closesAt)) {
            return "Player registration closed at " + closesAt + ".";
        }
        return null;
    }

    private LocalDate toLocalDate(Object val) {
        return val == null ? null : LocalDate.parse(val.toString());
    }

    private Instant toInstant(Object val) {
        if (val == null) {
            return null;
        }
        if (val instanceof Timestamp ts) {
            return ts.toInstant();
        }
        if (val instanceof Instant inst) {
            return inst;
        }
        return Instant.parse(val.toString());
    }

    private String sanitizeBaseUrl(String raw) {
        String trimmed = raw == null ? "" : raw.trim();
        if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
            return trimmed.replaceAll("/+$", "");
        }
        return "http://localhost:4201";
    }

    private String validateEmailFormat(String rawEmail, String label) {
        if (rawEmail == null || rawEmail.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + " is required.");
        }
        String trimmed = rawEmail.trim().toLowerCase(Locale.ROOT);
        if (trimmed.length() > 254 || !EMAIL_PATTERN.matcher(trimmed).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter a valid " + label + ".");
        }
        return trimmed;
    }

    private String validateMobileFormat(String rawPhone, String label, boolean required) {
        if (rawPhone == null || rawPhone.isBlank()) {
            if (required) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + " is required.");
            }
            return null;
        }
        String trimmed = rawPhone.trim();
        String digits = trimmed.replaceAll("[^0-9]", "");
        if (digits.length() < 10 || digits.length() > 15 || REPEATED_DIGIT_PATTERN.matcher(digits).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Please enter a valid 10-15 digit " + label + ".");
        }
        return trimmed;
    }

    @Transactional
    public PlayerOtpRequestResponse requestPlayerPortalOtp(String rawEmail) {
        String email = validateEmailFormat(rawEmail, "Registered Email");
        List<Map<String, Object>> playerRows = jdbcTemplate.queryForList("""
                SELECT p.full_name
                FROM players p
                WHERE p.deleted_at IS NULL AND LOWER(p.email) = LOWER(?)
                ORDER BY p.created_at DESC
                LIMIT 1
                """, email);
        if (playerRows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                    "No tournament registration was found for this email address.");
        }
        String playerName = String.valueOf(playerRows.get(0).get("full_name"));
        String otp = String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));
        Instant now = Instant.now();
        Instant expiresAt = now.plusSeconds(600);
        jdbcTemplate.update("""
                INSERT INTO player_portal_otps (id, email, otp_hash, expires_at, attempts, created_at)
                VALUES (?, ?, ?, ?, 0, ?)
                """, UUID.randomUUID(), email, sha256Hex(otp), Timestamp.from(expiresAt), Timestamp.from(now));

        emailDeliveryService.sendPlayerPortalOtpEmail(email, playerName, otp);
        String devOtp = environment.acceptsProfiles(Profiles.of("dev", "test")) ? otp : null;
        return new PlayerOtpRequestResponse(true, maskEmail(email), 600, devOtp);
    }

    @Transactional
    public PlayerOtpVerifyResponse verifyPlayerPortalOtp(String rawEmail, String rawOtp) {
        String email = validateEmailFormat(rawEmail, "Registered Email");
        if (rawOtp == null || !rawOtp.trim().matches("^\\d{6}$")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter the 6-digit OTP sent to your email.");
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT id, otp_hash, expires_at, attempts
                FROM player_portal_otps
                WHERE LOWER(email) = LOWER(?) AND verified_at IS NULL
                ORDER BY created_at DESC
                LIMIT 1
                """, email);
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "No active OTP request found. Please request a new code.");
        }
        Map<String, Object> row = rows.get(0);
        UUID otpId = (UUID) row.get("id");
        Instant expiresAt = toInstant(row.get("expires_at"));
        int attempts = ((Number) row.get("attempts")).intValue();
        if (expiresAt != null && Instant.now().isAfter(expiresAt)) {
            throw new ResponseStatusException(HttpStatus.GONE, "OTP has expired. Please request a new code.");
        }
        if (attempts >= 5) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many incorrect OTP attempts. Request a new code.");
        }
        String expectedHash = String.valueOf(row.get("otp_hash"));
        if (!expectedHash.equals(sha256Hex(rawOtp.trim()))) {
            jdbcTemplate.update("UPDATE player_portal_otps SET attempts = attempts + 1 WHERE id = ?", otpId);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Incorrect OTP code.");
        }
        Instant now = Instant.now();
        jdbcTemplate.update("UPDATE player_portal_otps SET verified_at = ? WHERE id = ?", Timestamp.from(now), otpId);

        byte[] rand = new byte[32];
        SECURE_RANDOM.nextBytes(rand);
        String rawToken = "pp_" + HexFormat.of().formatHex(rand);
        Instant sessionExpires = now.plusSeconds(7200);
        jdbcTemplate.update("""
                INSERT INTO player_portal_sessions (id, email, token_hash, expires_at, created_at)
                VALUES (?, ?, ?, ?, ?)
                """, UUID.randomUUID(), email, sha256Hex(rawToken), Timestamp.from(sessionExpires), Timestamp.from(now));

        return new PlayerOtpVerifyResponse(rawToken, email, sessionExpires);
    }

    @Transactional(readOnly = true)
    public PlayerHubResponse loadPlayerHub(String portalToken) {
        String email = requirePlayerPortalEmail(portalToken);
        List<Map<String, Object>> playerRows = jdbcTemplate.queryForList("""
                SELECT id, full_name, email, phone, gender, date_of_birth, club_name, city,
                       elo_rating, matches_played, matches_won
                FROM players
                WHERE deleted_at IS NULL AND LOWER(email) = LOWER(?)
                ORDER BY updated_at DESC, created_at DESC
                LIMIT 1
                """, email);
        if (playerRows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Player profile not found.");
        }
        Map<String, Object> profRow = playerRows.get(0);
        PlayerHubProfileDto profile = new PlayerHubProfileDto(
                (String) profRow.get("full_name"),
                (String) profRow.get("email"),
                (String) profRow.get("phone"),
                profRow.get("gender") != null ? String.valueOf(profRow.get("gender")) : "MALE",
                toLocalDate(profRow.get("date_of_birth")),
                (String) profRow.get("club_name"),
                (String) profRow.get("city"),
                profRow.get("elo_rating") != null ? ((Number) profRow.get("elo_rating")).intValue() : 1200,
                profRow.get("matches_played") != null ? ((Number) profRow.get("matches_played")).intValue() : 0,
                profRow.get("matches_won") != null ? ((Number) profRow.get("matches_won")).intValue() : 0
        );

        List<Map<String, Object>> regRows = jdbcTemplate.queryForList("""
                SELECT DISTINCT r.id AS reg_id, r.registration_code, r.organization_id, r.tournament_id,
                       r.category_id, r.status, r.payment_status, r.partner_wanted, r.partner_notes, r.created_at,
                       t.slug AS t_slug, t.name AS t_name, t.status AS t_status, t.registration_closes_at,
                       t.player_self_edit_enabled, t.player_edit_deadline, t.club_options_json,
                       c.name AS cat_name, c.match_format, c.discipline
                FROM registrations r
                JOIN tournaments t ON t.id = r.tournament_id
                JOIN tournament_categories c ON c.id = r.category_id
                JOIN registration_participants rp ON rp.registration_id = r.id AND rp.active_flag = TRUE
                JOIN players p ON p.id = rp.player_id
                WHERE LOWER(p.email) = LOWER(?) AND t.deleted_at IS NULL
                ORDER BY r.created_at DESC
                """, email);

        List<PlayerHubRegistrationDto> registrations = new ArrayList<>();
        for (Map<String, Object> rr : regRows) {
            registrations.add(buildPlayerHubRegistrationDto(rr, email));
        }

        List<Map<String, Object>> matchRows = jdbcTemplate.queryForList("""
                SELECT DISTINCT m.id AS match_id, t.name AS t_name, t.slug AS t_slug, c.name AS cat_name,
                       m.round_name, m.status, m.score_summary, m.winner_registration_id,
                       ct.name AS court_name, ms.scheduled_start, r.id AS my_reg_id,
                       COALESCE(ms.scheduled_start, m.created_at) AS sort_ts
                FROM registrations r
                JOIN registration_participants rp ON rp.registration_id = r.id AND rp.active_flag = TRUE
                JOIN players p ON p.id = rp.player_id
                JOIN match_participants mp ON mp.registration_id = r.id
                JOIN matches m ON m.id = mp.match_id AND m.is_bye = FALSE
                JOIN tournaments t ON t.id = m.tournament_id
                JOIN tournament_categories c ON c.id = m.category_id
                LEFT JOIN match_schedules ms ON ms.match_id = m.id AND ms.status <> 'CANCELLED'
                LEFT JOIN courts ct ON ct.id = ms.court_id
                WHERE LOWER(p.email) = LOWER(?)
                ORDER BY sort_ts DESC
                LIMIT 100
                """, email);

        List<PlayerHubMatchHistoryDto> matches = new ArrayList<>();
        for (Map<String, Object> mr : matchRows) {
            UUID matchId = (UUID) mr.get("match_id");
            List<String> ps = jdbcTemplate.queryForList(
                    "SELECT display_name FROM match_participants WHERE match_id = ? ORDER BY slot_number ASC",
                    String.class, matchId
            );
            UUID winnerRegId = (UUID) mr.get("winner_registration_id");
            UUID myRegId = (UUID) mr.get("my_reg_id");
            boolean won = winnerRegId != null && winnerRegId.equals(myRegId);
            matches.add(new PlayerHubMatchHistoryDto(
                    matchId,
                    (String) mr.get("t_name"),
                    (String) mr.get("t_slug"),
                    (String) mr.get("cat_name"),
                    (String) mr.get("round_name"),
                    ps.size() >= 1 ? ps.get(0) : "Player 1",
                    ps.size() >= 2 ? ps.get(1) : "Player 2",
                    (String) mr.get("score_summary"),
                    (String) mr.get("status"),
                    (String) mr.get("court_name"),
                    toInstant(mr.get("scheduled_start")),
                    won
            ));
        }

        List<PlayerHubCertificateDto> certificates = jdbcTemplate.query("""
                SELECT DISTINCT cert.id AS cert_id, cert.verification_code, t.name AS t_name,
                       c.name AS cat_name, cert.award_title, cert.recipient_name, cert.issued_at
                FROM certificates cert
                JOIN registrations r ON r.id = cert.registration_id
                JOIN registration_participants rp ON rp.registration_id = r.id AND rp.active_flag = TRUE
                JOIN players p ON p.id = rp.player_id
                JOIN tournaments t ON t.id = cert.tournament_id
                JOIN tournament_categories c ON c.id = cert.category_id
                WHERE LOWER(p.email) = LOWER(?) AND cert.status = 'ISSUED'
                ORDER BY cert.issued_at DESC
                """, (rs, idx) -> new PlayerHubCertificateDto(
                rs.getObject("cert_id", UUID.class),
                rs.getString("verification_code"),
                rs.getString("t_name"),
                rs.getString("cat_name"),
                rs.getString("award_title"),
                rs.getString("recipient_name"),
                toInstant(rs.getTimestamp("issued_at"))
        ), email);

        return new PlayerHubResponse(profile, registrations, matches, certificates);
    }

    @Transactional
    public PublicFileAssetHelper.UploadedAssetDto uploadPlayerHubFile(
            String portalToken,
            UUID tournamentId,
            Integer maxFileMb,
            String originalFilename,
            String mimeType,
            byte[] content
    ) {
        String email = requirePlayerPortalEmail(portalToken);
        Integer owns = jdbcTemplate.queryForObject("""
                SELECT COUNT(*) FROM registrations r
                JOIN registration_participants rp ON rp.registration_id = r.id AND rp.active_flag = TRUE
                JOIN players p ON p.id = rp.player_id
                WHERE r.tournament_id = ? AND LOWER(p.email) = LOWER(?)
                """, Integer.class, tournamentId, email);
        if (owns == null || owns == 0) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No registration found in this tournament for your account.");
        }
        Map<String, Object> t = findTournamentMapById(tournamentId);
        if (t == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found.");
        }
        UUID orgId = (UUID) t.get("organization_id");
        return fileAssetHelper.storeUpload(orgId, "PUBLIC_REG_FILE", tournamentId,
                originalFilename, mimeType, content, maxFileMb);
    }

    @Transactional
    public PlayerHubRegistrationDto updatePlayerRegistrationViaPortal(
            String portalToken,
            UUID registrationId,
            PlayerSelfEditRequest req
    ) {
        String sessionEmail = requirePlayerPortalEmail(portalToken);
        if (req == null || req.fullName() == null || req.fullName().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Full Name is required.");
        }
        String validPhone = validateMobileFormat(req.phone(), "Mobile Number", true);

        List<Map<String, Object>> regRows = jdbcTemplate.queryForList("""
                SELECT r.id AS reg_id, r.registration_code, r.organization_id, r.tournament_id,
                       r.category_id, r.status, r.payment_status, r.partner_wanted, r.partner_notes, r.created_at,
                       t.slug AS t_slug, t.name AS t_name, t.status AS t_status, t.registration_closes_at,
                       t.player_self_edit_enabled, t.player_edit_deadline, t.club_options_json,
                       c.name AS cat_name, c.match_format, c.discipline
                FROM registrations r
                JOIN tournaments t ON t.id = r.tournament_id
                JOIN tournament_categories c ON c.id = r.category_id
                WHERE r.id = ? AND t.deleted_at IS NULL
                """, registrationId);
        if (regRows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Registration not found.");
        }
        Map<String, Object> rr = regRows.get(0);
        UUID orgId = (UUID) rr.get("organization_id");
        UUID tournamentId = (UUID) rr.get("tournament_id");
        UUID categoryId = (UUID) rr.get("category_id");
        String matchFormat = String.valueOf(rr.get("match_format"));

        List<PlayerHubRegistrationPlayerDto> parts = loadRegistrationParticipants(registrationId);
        if (parts.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Primary registrant not found.");
        }
        PlayerHubRegistrationPlayerDto p1 = parts.get(0);
        if (p1.email() == null || !p1.email().trim().equalsIgnoreCase(sessionEmail)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Only the primary registrant (" + maskEmail(p1.email()) + ") can edit this registration.");
        }

        boolean selfEditEnabled = !Boolean.FALSE.equals(rr.get("player_self_edit_enabled"));
        Instant editDeadline = toInstant(rr.get("player_edit_deadline"));
        if (editDeadline == null) {
            editDeadline = toInstant(rr.get("registration_closes_at"));
        }
        String tStatus = String.valueOf(rr.get("t_status"));
        String regStatus = String.valueOf(rr.get("status"));
        if (!selfEditEnabled) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Self-editing is disabled by the tournament organizer.");
        }
        if ("CANCELLED".equals(tStatus) || "COMPLETED".equals(tStatus) || "ARCHIVED".equals(tStatus)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tournament is closed for self-editing (" + tStatus + ").");
        }
        if ("WITHDRAWN".equals(regStatus) || "REJECTED".equals(regStatus) || "CANCELLED".equals(regStatus)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot edit registration with status " + regStatus + ".");
        }
        if (editDeadline != null && Instant.now().isAfter(editDeadline)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "The self-editing deadline (" + editDeadline + ") has passed.");
        }

        String normGender = (req.gender() != null && !req.gender().isBlank())
                ? req.gender().trim().toUpperCase(Locale.ROOT)
                : p1.gender();
        boolean isMinor = req.dateOfBirth() != null
                && java.time.Period.between(req.dateOfBirth(), LocalDate.now()).getYears() < 18;
        String cleanClub = req.clubName() != null ? req.clubName().trim() : p1.clubName();
        jdbcTemplate.update("""
                UPDATE players
                SET full_name = ?, phone = ?, gender = ?, date_of_birth = ?, is_minor = ?, club_name = ?, updated_at = NOW()
                WHERE id = ? AND organization_id = ?
                """,
                req.fullName().trim(),
                validPhone,
                normGender,
                req.dateOfBirth(),
                isMinor,
                cleanClub != null && !cleanClub.isBlank() ? cleanClub : null,
                p1.playerId(),
                orgId
        );

        Integer drawCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM draws WHERE category_id = ? AND status = 'PUBLISHED'",
                Integer.class, categoryId
        );
        boolean drawPublished = drawCount != null && drawCount > 0;

        boolean partnerWanted = Boolean.TRUE.equals(req.partnerWanted());
        UUID partnerId = parts.size() >= 2 ? parts.get(1).playerId() : null;
        if ("DOUBLES".equalsIgnoreCase(matchFormat) && !drawPublished && !partnerWanted) {
            if (req.partnerFullName() == null || req.partnerFullName().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Partner Full Name is required.");
            }
            String validPartnerEmail = validateEmailFormat(req.partnerEmail(), "Partner Email Address");
            String validPartnerPhone = validateMobileFormat(req.partnerPhone(), "Partner Mobile Number", false);
            if (validPartnerEmail.equalsIgnoreCase(sessionEmail)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Partner Email cannot be the same as Player 1's email.");
            }
            String p2Gender = (req.partnerGender() != null && !req.partnerGender().isBlank())
                    ? req.partnerGender().trim().toUpperCase(Locale.ROOT)
                    : (parts.size() >= 2 ? parts.get(1).gender() : "FEMALE");
            String p2Club = (req.partnerClubName() != null && !req.partnerClubName().isBlank())
                    ? req.partnerClubName().trim()
                    : cleanClub;
            partnerId = findOrCreatePlayer(
                    orgId, tournamentId, req.partnerFullName().trim(), validPartnerEmail, validPartnerPhone,
                    p2Gender, req.partnerDateOfBirth(), p2Club, null, null, req.partnerCustomValues()
            );
            jdbcTemplate.update("""
                    UPDATE players
                    SET full_name = ?, phone = COALESCE(?, phone), gender = ?, date_of_birth = COALESCE(?, date_of_birth),
                        club_name = COALESCE(NULLIF(?, ''), club_name), updated_at = NOW()
                    WHERE id = ? AND organization_id = ?
                    """,
                    req.partnerFullName().trim(), validPartnerPhone, p2Gender, req.partnerDateOfBirth(),
                    p2Club != null ? p2Club : "", partnerId, orgId
            );
        }

        registrationService.applyPublicSelfEdit(
                orgId,
                tournamentId,
                registrationId,
                new RegistrationService.PublicSelfEditCommand(
                        p1.playerId(),
                        partnerId,
                        partnerWanted,
                        req.partnerNotes(),
                        req.customValues(),
                        req.partnerCustomValues()
                )
        );

        Map<String, Object> refreshedRow = jdbcTemplate.queryForMap("""
                SELECT r.id AS reg_id, r.registration_code, r.organization_id, r.tournament_id,
                       r.category_id, r.status, r.payment_status, r.partner_wanted, r.partner_notes, r.created_at,
                       t.slug AS t_slug, t.name AS t_name, t.status AS t_status, t.registration_closes_at,
                       t.player_self_edit_enabled, t.player_edit_deadline, t.club_options_json,
                       c.name AS cat_name, c.match_format, c.discipline
                FROM registrations r
                JOIN tournaments t ON t.id = r.tournament_id
                JOIN tournament_categories c ON c.id = r.category_id
                WHERE r.id = ?
                """, registrationId);
        return buildPlayerHubRegistrationDto(refreshedRow, sessionEmail);
    }

    private PlayerHubRegistrationDto buildPlayerHubRegistrationDto(Map<String, Object> rr, String sessionEmail) {
        UUID regId = (UUID) rr.get("reg_id");
        UUID orgId = (UUID) rr.get("organization_id");
        UUID tid = (UUID) rr.get("tournament_id");
        UUID categoryId = (UUID) rr.get("category_id");
        String matchFormat = String.valueOf(rr.get("match_format"));
        String tStatus = String.valueOf(rr.get("t_status"));
        String regStatus = String.valueOf(rr.get("status"));

        List<PlayerHubRegistrationPlayerDto> parts = loadRegistrationParticipants(regId);
        PlayerHubRegistrationPlayerDto p1 = parts.isEmpty() ? null : parts.get(0);
        PlayerHubRegistrationPlayerDto p2 = parts.size() >= 2 ? parts.get(1) : null;
        boolean isPrimary = p1 != null && p1.email() != null && p1.email().trim().equalsIgnoreCase(sessionEmail);

        boolean selfEditEnabled = !Boolean.FALSE.equals(rr.get("player_self_edit_enabled"));
        Instant editDeadline = toInstant(rr.get("player_edit_deadline"));
        if (editDeadline == null) {
            editDeadline = toInstant(rr.get("registration_closes_at"));
        }
        Integer drawCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM draws WHERE category_id = ? AND status = 'PUBLISHED'",
                Integer.class, categoryId
        );
        boolean drawPublished = drawCount != null && drawCount > 0;

        String blockedReason = null;
        if (!isPrimary) {
            blockedReason = "Registered as Doubles Partner — only Primary Player 1 can edit this entry.";
        } else if (!selfEditEnabled) {
            blockedReason = "Organizer has disabled self-editing for this tournament.";
        } else if ("CANCELLED".equals(tStatus) || "COMPLETED".equals(tStatus) || "ARCHIVED".equals(tStatus)) {
            blockedReason = "Tournament is closed (" + tStatus + ").";
        } else if ("WITHDRAWN".equals(regStatus) || "REJECTED".equals(regStatus) || "CANCELLED".equals(regStatus)) {
            blockedReason = "Registration status is " + regStatus + ".";
        } else if (editDeadline != null && Instant.now().isAfter(editDeadline)) {
            blockedReason = "Self-edit deadline has passed.";
        }
        boolean canEdit = blockedReason == null;
        boolean canEditPartner = canEdit && "DOUBLES".equalsIgnoreCase(matchFormat) && !drawPublished;

        List<DynamicRegistrationFormService.FormFieldDto> fields = dynamicFormService.listFields(orgId, tid, categoryId, false);
        List<DynamicRegistrationFormService.CustomValueInput> p1Custom = new ArrayList<>();
        List<DynamicRegistrationFormService.CustomValueInput> p2Custom = new ArrayList<>();
        List<Map<String, Object>> valRows = jdbcTemplate.queryForList("""
                SELECT field_key, value_text, file_asset_id, player_id
                FROM registration_custom_values
                WHERE registration_id = ?
                ORDER BY created_at ASC
                """, regId);
        for (Map<String, Object> vr : valRows) {
            UUID valPlayerId = (UUID) vr.get("player_id");
            String rawKey = vr.get("field_key") != null ? String.valueOf(vr.get("field_key")) : "";
            boolean isPartnerRow = (p2 != null && p2.playerId().equals(valPlayerId))
                    || rawKey.startsWith("partner_");
            String normalizedKey = isPartnerRow ? rawKey.replaceFirst("^partner_", "") : rawKey;
            var item = new DynamicRegistrationFormService.CustomValueInput(
                    normalizedKey,
                    (String) vr.get("value_text"),
                    (UUID) vr.get("file_asset_id")
            );
            if (isPartnerRow) {
                p2Custom.add(item);
            } else {
                p1Custom.add(item);
            }
        }

        return new PlayerHubRegistrationDto(
                regId,
                (String) rr.get("registration_code"),
                orgId,
                tid,
                (String) rr.get("t_slug"),
                (String) rr.get("t_name"),
                tStatus,
                categoryId,
                (String) rr.get("cat_name"),
                matchFormat,
                String.valueOf(rr.get("discipline")),
                regStatus,
                String.valueOf(rr.get("payment_status")),
                isPrimary,
                Boolean.TRUE.equals(rr.get("partner_wanted")),
                (String) rr.get("partner_notes"),
                selfEditEnabled,
                editDeadline,
                drawPublished,
                canEdit,
                canEditPartner,
                blockedReason,
                toInstant(rr.get("created_at")),
                p1,
                p2,
                parseClubOptions(rr.get("club_options_json")),
                fields,
                p1Custom,
                p2Custom
        );
    }

    private List<PlayerHubRegistrationPlayerDto> loadRegistrationParticipants(UUID regId) {
        return jdbcTemplate.query("""
                SELECT p.id, p.full_name, p.email, p.phone, p.gender, p.date_of_birth, p.club_name
                FROM registration_participants rp
                JOIN players p ON p.id = rp.player_id
                WHERE rp.registration_id = ? AND rp.active_flag = TRUE
                ORDER BY rp.created_at ASC, rp.id ASC
                """, (rs, idx) -> new PlayerHubRegistrationPlayerDto(
                rs.getObject("id", UUID.class),
                rs.getString("full_name"),
                rs.getString("email"),
                rs.getString("phone"),
                rs.getString("gender"),
                toLocalDate(rs.getDate("date_of_birth")),
                rs.getString("club_name")
        ), regId);
    }

    private String requirePlayerPortalEmail(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Player Portal authentication token is required.");
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT email, expires_at
                FROM player_portal_sessions
                WHERE token_hash = ? AND revoked_at IS NULL
                LIMIT 1
                """, sha256Hex(rawToken.trim()));
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or expired Player Portal session. Verify via OTP again.");
        }
        Instant exp = toInstant(rows.get(0).get("expires_at"));
        if (exp != null && Instant.now().isAfter(exp)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Player Portal session expired. Please verify with a fresh OTP.");
        }
        return String.valueOf(rows.get(0).get("email"));
    }

    private String sha256Hex(String raw) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    private String maskEmail(String email) {
        if (email == null || !email.contains("@")) return "***";
        int at = email.indexOf('@');
        if (at <= 2) return "***" + email.substring(at);
        return email.substring(0, 2) + "***" + email.substring(at);
    }
}
