package com.tournamentos.publicportal;

import com.tournamentos.payments.PaymentService;
import com.tournamentos.players.PlayerService;
import com.tournamentos.registrations.RegistrationService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class PublicTournamentService {

    private final JdbcTemplate jdbcTemplate;
    private final PlayerService playerService;
    private final RegistrationService registrationService;
    private final PaymentService paymentService;

    public PublicTournamentService(
            JdbcTemplate jdbcTemplate,
            PlayerService playerService,
            RegistrationService registrationService,
            PaymentService paymentService
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.playerService = playerService;
        this.registrationService = registrationService;
        this.paymentService = paymentService;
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
            String status
    ) {}

    public record PublicCategoryDto(
            UUID id,
            String code,
            String name,
            String discipline,
            String matchFormat,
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
            List<PublicCategoryDto> categories
    ) {}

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
            String roundName,
            String courtName,
            String player1Name,
            String player2Name,
            int currentGame,
            int side1Points,
            int side2Points,
            String scoreSummary,
            String status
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
            String partnerGender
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

    @Transactional(readOnly = true)
    public List<PublicTournamentSummaryDto> listPublishedTournaments() {
        return jdbcTemplate.query("""
                SELECT t.slug, t.name, o.name AS org_name, t.level, t.venue_name, t.city,
                       t.start_date, t.end_date, t.status
                FROM tournaments t
                JOIN organizations o ON o.id = t.organization_id
                WHERE t.is_public = TRUE AND t.status NOT IN ('DRAFT', 'CANCELLED', 'ARCHIVED')
                ORDER BY t.start_date ASC NULLS LAST, t.created_at DESC
                """, (rs, idx) -> new PublicTournamentSummaryDto(
                rs.getString("slug"),
                rs.getString("name"),
                rs.getString("org_name"),
                rs.getString("level"),
                rs.getString("venue_name"),
                rs.getString("city"),
                rs.getObject("start_date", LocalDate.class),
                rs.getObject("end_date", LocalDate.class),
                rs.getString("status")
        ));
    }

    @Transactional(readOnly = true)
    public PublicTournamentDetailDto getPublicTournament(String slug) {
        Map<String, Object> t = requirePublishedTournament(slug);
        UUID tid = (UUID) t.get("id");

        List<PublicCategoryDto> cats = jdbcTemplate.query("""
                SELECT c.id, c.code, c.name, c.discipline, c.match_format, c.draw_format,
                       c.entry_fee_minor, c.currency, c.max_entries,
                       (SELECT COUNT(*) FROM registrations r WHERE r.category_id = c.id AND r.status IN ('APPROVED', 'RESERVED')) AS reg_count
                FROM tournament_categories c
                WHERE c.tournament_id = ?
                ORDER BY c.sort_order ASC, c.name ASC
                """, (rs, idx) -> new PublicCategoryDto(
                rs.getObject("id", UUID.class),
                rs.getString("code"),
                rs.getString("name"),
                rs.getString("discipline"),
                rs.getString("match_format"),
                rs.getString("draw_format"),
                rs.getLong("entry_fee_minor"),
                rs.getString("currency"),
                rs.getInt("max_entries"),
                rs.getLong("reg_count")
        ), tid);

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
                t.get("start_date") != null ? LocalDate.parse(t.get("start_date").toString()) : null,
                t.get("end_date") != null ? LocalDate.parse(t.get("end_date").toString()) : null,
                (String) t.get("status"),
                cats
        );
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
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT ss.match_id, m.match_code, c.name AS cat_name, m.round_name,
                       ct.name AS court_name, ss.current_game, ss.status, m.score_summary,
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
        List<PublicLiveMatchDto> list = new ArrayList<>();
        for (Map<String, Object> r : rows) {
            UUID mid = (UUID) r.get("match_id");
            List<String> ps = names.getOrDefault(mid, List.of("Player 1", "Player 2"));
            list.add(new PublicLiveMatchDto(
                    mid, (String) r.get("match_code"), (String) r.get("cat_name"), (String) r.get("round_name"),
                    (String) r.get("court_name"), ps.size() >= 1 ? ps.get(0) : "Player 1", ps.size() >= 2 ? ps.get(1) : "Player 2",
                    ((Number) r.get("current_game")).intValue(),
                    ((Number) r.get("s1_pts")).intValue(),
                    ((Number) r.get("s2_pts")).intValue(),
                    (String) r.get("score_summary"),
                    (String) r.get("status")
            ));
        }
        return list;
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
    public PublicRegistrationResponse registerPublicPlayer(String slug, PublicRegistrationRequest req) {
        Map<String, Object> t = requirePublishedTournament(slug);
        UUID orgId = (UUID) t.get("organization_id");
        UUID tid = (UUID) t.get("id");
        if (req == null || req.categoryId() == null || req.fullName() == null || req.fullName().isBlank()
                || req.email() == null || req.email().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "categoryId, fullName, and email are required.");
        }

        UUID player1Id = findOrCreatePlayer(orgId, req.fullName(), req.email(), req.phone(), req.gender(),
                req.dateOfBirth(), req.clubName(), req.guardianName(), req.guardianPhone());

        UUID partnerId = null;
        if (req.partnerFullName() != null && !req.partnerFullName().isBlank()) {
            partnerId = findOrCreatePlayer(orgId, req.partnerFullName(), req.partnerEmail(), null,
                    req.partnerGender() != null ? req.partnerGender() : req.gender(), null, req.clubName(), null, null);
        }

        var reg = registrationService.register(orgId, tid, null, new RegistrationService.CreateRegistrationRequest(
                req.categoryId(), player1Id, partnerId, true
        ));

        UUID paymentOrderId = null;
        String gatewayOrderId = null;
        if (reg.entryFeeMinor() > 0) {
            var order = paymentService.createEntryFeeOrder(orgId, null, new PaymentService.CreateEntryFeeOrderRequest(
                    reg.id(), req.fullName().trim(), req.email().trim().toLowerCase()
            ));
            paymentOrderId = order.id();
            gatewayOrderId = order.gatewayOrderId();
        }

        return new PublicRegistrationResponse(
                reg.registrationCode(), reg.status(), reg.paymentStatus(),
                paymentOrderId, gatewayOrderId, reg.entryFeeMinor(), reg.currency()
        );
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

    private UUID findOrCreatePlayer(
            UUID orgId, String fullName, String email, String phone, String gender,
            LocalDate dob, String clubName, String guardianName, String guardianPhone
    ) {
        if (email != null && !email.isBlank()) {
            List<UUID> found = jdbcTemplate.queryForList(
                    "SELECT id FROM players WHERE organization_id = ? AND LOWER(email) = LOWER(?) LIMIT 1",
                    UUID.class, orgId, email.trim());
            if (!found.isEmpty()) return found.get(0);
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
                    r.get("scheduled_start") != null ? ((java.sql.Timestamp) r.get("scheduled_start")).toInstant() : null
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
                       t.level, t.venue_name, t.city, t.country, t.timezone, t.start_date, t.end_date, t.status
                FROM tournaments t
                JOIN organizations o ON o.id = t.organization_id
                WHERE t.slug = ? AND t.is_public = TRUE AND t.status NOT IN ('DRAFT', 'CANCELLED', 'ARCHIVED')
                """, slug);
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Published tournament not found.");
        }
        return rows.get(0);
    }
}
