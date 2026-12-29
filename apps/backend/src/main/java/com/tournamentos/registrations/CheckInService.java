package com.tournamentos.registrations;

import com.tournamentos.audit.AuditService;
import com.tournamentos.shared.AuthenticatedPrincipal;
import com.tournamentos.shared.MatchParticipantCheckedInEvent;
import com.tournamentos.shared.QrCodeUtil;
import com.tournamentos.shared.TokenHashUtil;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/**
 * Manages Admin QR check-in sessions (Tournament, Category, and Match-specific),
 * public player self-verification (Registration Code + Contact, Mobile OTP, or Authenticated Account),
 * duplicate prevention, live attendance dashboard stats, manual corrections with audit trail, and CSV/XLSX exports.
 */
@Service
public class CheckInService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final int OTP_MAX_ATTEMPTS = 5;
    private static final long OTP_TTL_SECONDS = 600;

    private final JdbcTemplate jdbcTemplate;
    private final AuditService auditService;
    private final ApplicationEventPublisher eventPublisher;
    private final Environment environment;

    public CheckInService(
            JdbcTemplate jdbcTemplate,
            AuditService auditService,
            ApplicationEventPublisher eventPublisher,
            Environment environment
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.auditService = auditService;
        this.eventPublisher = eventPublisher;
        this.environment = environment;
    }

    public record CheckInSessionDto(
            UUID id,
            UUID organizationId,
            UUID tournamentId,
            UUID categoryId,
            String categoryName,
            UUID matchId,
            String matchCode,
            String scopeType,
            String title,
            String token,
            String sharePath,
            String verificationMode,
            boolean active,
            Instant startsAt,
            Instant closesAt,
            Instant expiresAt,
            Instant revokedAt,
            long scanCount,
            Instant createdAt
    ) {}

    public record CreateSessionRequest(
            String scopeType,
            UUID categoryId,
            UUID matchId,
            String title,
            String verificationMode,
            Instant startsAt,
            Instant closesAt,
            Instant expiresAt
    ) {}

    public record UpdateSessionRequest(
            Boolean active,
            String verificationMode,
            Instant startsAt,
            Instant closesAt,
            Instant expiresAt
    ) {}

    public record CategoryAttendanceDto(
            UUID categoryId,
            String categoryName,
            String discipline,
            long totalRegistered,
            long checkedInCount,
            long notCheckedInCount,
            int percentage
    ) {}

    public record AttendanceEntryDto(
            UUID registrationId,
            String registrationCode,
            UUID categoryId,
            String categoryName,
            String participantName,
            String status,
            boolean checkedIn,
            Instant checkedInAt,
            String checkInMethod,
            String verificationMethod,
            String correctionReason,
            int matchCheckInsCount
    ) {}

    public record CheckInDashboardDto(
            UUID tournamentId,
            boolean checkInEnabled,
            long totalRegistered,
            long totalApproved,
            long totalCheckedIn,
            long notCheckedIn,
            int checkInPercentage,
            List<CategoryAttendanceDto> categoryStats,
            List<AttendanceEntryDto> entries
    ) {
        public CheckInDashboardDto(
                UUID tournamentId, long totalRegistered, long totalApproved, long totalCheckedIn,
                long notCheckedIn, int checkInPercentage, List<CategoryAttendanceDto> categoryStats,
                List<AttendanceEntryDto> entries
        ) {
            this(tournamentId, true, totalRegistered, totalApproved, totalCheckedIn, notCheckedIn,
                    checkInPercentage, categoryStats, entries);
        }
    }

    public record CorrectAttendanceRequest(
            String action,
            String reason,
            UUID matchId
    ) {}

    public record PublicCategorySummary(UUID id, String name, String discipline) {}

    public record PublicCheckInContextDto(
            boolean accessible,
            String blockMessage,
            String tournamentName,
            String venueName,
            String city,
            String scopeType,
            String sessionTitle,
            UUID categoryId,
            String categoryName,
            UUID matchId,
            String matchCode,
            String matchSummary,
            String verificationMode,
            Instant startsAt,
            Instant closesAt,
            Instant expiresAt,
            List<PublicCategorySummary> categories
    ) {}

    public record RequestOtpRequest(
            String phone,
            String registrationCode,
            UUID categoryId
    ) {}

    public record RequestOtpResponse(
            UUID challengeId,
            String maskedPhone,
            Instant expiresAt,
            String sandboxOtpPreview
    ) {}

    public record VerifySelfCheckInRequest(
            String method,
            UUID categoryId,
            String registrationCode,
            String contact,
            UUID challengeId,
            String otp
    ) {}

    public record VerifySelfCheckInResponse(
            boolean checkedIn,
            boolean alreadyCheckedIn,
            Instant checkedInAt,
            String registrationCode,
            String participantName,
            String categoryName,
            String scopeType,
            String matchCode,
            String verificationMethod,
            String message
    ) {}

    @Transactional
    public CheckInSessionDto createSession(UUID orgId, UUID tournamentId, UUID actorUserId, CreateSessionRequest req) {
        requireTournamentOwned(orgId, tournamentId);
        if (!isTournamentCheckInEnabled(tournamentId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "QR Check-In is disabled for this tournament.");
        }
        String scope = normalizeScope(req != null ? req.scopeType() : null, req != null ? req.categoryId() : null, req != null ? req.matchId() : null);
        UUID categoryId = req != null ? req.categoryId() : null;
        UUID matchId = req != null ? req.matchId() : null;

        if ("CATEGORY".equals(scope) && categoryId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "categoryId is required for CATEGORY check-in session.");
        }
        if ("MATCH".equals(scope) && matchId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "matchId is required for MATCH check-in session.");
        }
        if (categoryId != null) {
            assertCategoryInTournament(tournamentId, categoryId);
        }
        if (matchId != null) {
            categoryId = assertMatchInTournament(tournamentId, matchId);
        }
        if (req != null && req.startsAt() != null && req.expiresAt() != null && req.expiresAt().isBefore(req.startsAt())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Expiry time must be after start time.");
        }

        String title = (req != null && req.title() != null && !req.title().isBlank())
                ? req.title().trim()
                : switch (scope) {
                    case "CATEGORY" -> "Category Venue Check-In QR";
                    case "MATCH" -> "Match Court Check-In QR";
                    default -> "Main Tournament Check-In Desk QR";
                };
        String mode = normalizeVerificationMode(req != null ? req.verificationMode() : null);

        UUID id = UUID.randomUUID();
        String token = "chk_" + TokenHashUtil.generateOpaqueToken(24);
        jdbcTemplate.update(
                """
                INSERT INTO check_in_sessions (
                    id, organization_id, tournament_id, category_id, match_id, scope_type,
                    title, token, verification_mode, is_active, starts_at, closes_at, expires_at, created_by_user_id
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, ?, ?, ?, ?)
                """,
                id, orgId, tournamentId, categoryId, matchId, scope, title, token, mode,
                toTs(req != null ? req.startsAt() : null),
                toTs(req != null ? req.closesAt() : null),
                toTs(req != null ? req.expiresAt() : null),
                actorUserId
        );
        auditService.record(orgId, actorUserId, "CHECK_IN_SESSION_CREATED", "CHECK_IN_SESSION", id.toString(),
                "{\"scope\":\"" + scope + "\"}");
        return getSession(orgId, tournamentId, id);
    }

    @Transactional(readOnly = true)
    public List<CheckInSessionDto> listSessions(UUID orgId, UUID tournamentId) {
        requireTournamentOwned(orgId, tournamentId);
        return jdbcTemplate.query(
                """
                SELECT s.*, c.name AS category_name, m.match_code
                FROM check_in_sessions s
                LEFT JOIN tournament_categories c ON c.id = s.category_id
                LEFT JOIN matches m ON m.id = s.match_id
                WHERE s.organization_id = ? AND s.tournament_id = ? AND s.revoked_at IS NULL
                ORDER BY s.created_at DESC
                """,
                (rs, idx) -> mapSessionRow(rs),
                orgId, tournamentId
        );
    }

    @Transactional
    public CheckInSessionDto updateSession(UUID orgId, UUID tournamentId, UUID sessionId, UUID actorUserId, UpdateSessionRequest req) {
        CheckInSessionDto current = getSession(orgId, tournamentId, sessionId);
        Instant startsAt = req.startsAt() != null ? req.startsAt() : current.startsAt();
        Instant expiresAt = req.expiresAt() != null ? req.expiresAt() : current.expiresAt();
        if (startsAt != null && expiresAt != null && expiresAt.isBefore(startsAt)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Expiry time must be after start time.");
        }
        boolean nextActive = req.active() != null ? req.active() : current.active();
        String mode = req.verificationMode() != null ? normalizeVerificationMode(req.verificationMode()) : current.verificationMode();
        jdbcTemplate.update(
                """
                UPDATE check_in_sessions
                SET is_active = ?, verification_mode = ?, starts_at = ?, closes_at = ?, expires_at = ?, updated_at = NOW()
                WHERE id = ? AND organization_id = ? AND tournament_id = ? AND revoked_at IS NULL
                """,
                nextActive, mode, toTs(startsAt), toTs(req.closesAt() != null ? req.closesAt() : current.closesAt()),
                toTs(expiresAt), sessionId, orgId, tournamentId
        );
        auditService.record(orgId, actorUserId, "CHECK_IN_SESSION_UPDATED", "CHECK_IN_SESSION", sessionId.toString(), null);
        return getSession(orgId, tournamentId, sessionId);
    }

    @Transactional
    public CheckInSessionDto regenerateSessionToken(UUID orgId, UUID tournamentId, UUID sessionId, UUID actorUserId) {
        getSession(orgId, tournamentId, sessionId);
        String newToken = "chk_" + TokenHashUtil.generateOpaqueToken(24);
        jdbcTemplate.update(
                "UPDATE check_in_sessions SET token = ?, is_active = TRUE, updated_at = NOW() WHERE id = ? AND organization_id = ? AND tournament_id = ?",
                newToken, sessionId, orgId, tournamentId
        );
        auditService.record(orgId, actorUserId, "CHECK_IN_SESSION_REGENERATED", "CHECK_IN_SESSION", sessionId.toString(), null);
        return getSession(orgId, tournamentId, sessionId);
    }

    @Transactional
    public void revokeSession(UUID orgId, UUID tournamentId, UUID sessionId, UUID actorUserId) {
        getSession(orgId, tournamentId, sessionId);
        jdbcTemplate.update(
                "UPDATE check_in_sessions SET revoked_at = NOW(), is_active = FALSE, updated_at = NOW() WHERE id = ? AND organization_id = ? AND tournament_id = ?",
                sessionId, orgId, tournamentId
        );
        auditService.record(orgId, actorUserId, "CHECK_IN_SESSION_REVOKED", "CHECK_IN_SESSION", sessionId.toString(), null);
    }

    @Transactional(readOnly = true)
    public byte[] generateSessionQrPng(UUID orgId, UUID tournamentId, UUID sessionId, String origin) {
        CheckInSessionDto s = getSession(orgId, tournamentId, sessionId);
        String url = (origin != null && !origin.isBlank() ? origin.replaceAll("/$", "") : "") + s.sharePath();
        return QrCodeUtil.generatePng(url, 360);
    }

    @Transactional(readOnly = true)
    public CheckInDashboardDto getDashboard(UUID orgId, UUID tournamentId, UUID categoryId, String statusFilter, String query) {
        requireTournamentOwned(orgId, tournamentId);

        List<Map<String, Object>> regRows = jdbcTemplate.queryForList(
                """
                SELECT r.id AS registration_id, r.registration_code, r.category_id, c.name AS category_name, c.discipline,
                       r.entry_type, r.status, COALESCE(t.display_name, STRING_AGG(p.full_name, ' / ' ORDER BY rp.created_at ASC)) AS participant_name,
                       chk.id AS check_in_id, chk.checked_in_at, chk.check_in_method, chk.verification_method, chk.correction_reason,
                       COALESCE((SELECT COUNT(*) FROM match_check_in_records mcr WHERE mcr.registration_id = r.id), 0) AS match_check_in_count
                FROM registrations r
                JOIN tournament_categories c ON c.id = r.category_id
                LEFT JOIN teams t ON t.id = r.team_id
                LEFT JOIN registration_participants rp ON rp.registration_id = r.id AND rp.active_flag = TRUE
                LEFT JOIN players p ON p.id = rp.player_id
                LEFT JOIN check_in_records chk ON chk.registration_id = r.id
                WHERE r.organization_id = ? AND r.tournament_id = ?
                  AND r.status IN ('APPROVED', 'SUBMITTED', 'PAYMENT_PENDING', 'WAITLISTED')
                GROUP BY r.id, r.registration_code, r.category_id, c.name, c.discipline, r.entry_type, r.status,
                         t.display_name, chk.id, chk.checked_in_at, chk.check_in_method, chk.verification_method, chk.correction_reason, c.sort_order
                ORDER BY c.sort_order ASC, r.created_at DESC
                """,
                orgId, tournamentId
        );

        Map<UUID, long[]> catCounters = new LinkedHashMap<>();
        Map<UUID, String[]> catMeta = new LinkedHashMap<>();
        long totalRegistered = 0;
        long totalApproved = 0;
        long totalCheckedIn = 0;

        List<AttendanceEntryDto> entries = new ArrayList<>();
        String statusNorm = statusFilter != null ? statusFilter.trim().toUpperCase(Locale.ROOT) : "ALL";
        String qLower = query != null ? query.trim().toLowerCase(Locale.ROOT) : "";

        for (Map<String, Object> row : regRows) {
            UUID catId = (UUID) row.get("category_id");
            String catName = str(row.get("category_name"));
            String discipline = str(row.get("discipline"));
            String regStatus = str(row.get("status"));
            boolean checkedIn = row.get("check_in_id") != null;

            totalRegistered++;
            if ("APPROVED".equals(regStatus)) totalApproved++;
            if (checkedIn) totalCheckedIn++;

            catMeta.putIfAbsent(catId, new String[]{catName, discipline});
            long[] counts = catCounters.computeIfAbsent(catId, k -> new long[2]);
            counts[0]++;
            if (checkedIn) counts[1]++;

            if (categoryId != null && !categoryId.equals(catId)) continue;
            if ("CHECKED_IN".equals(statusNorm) && !checkedIn) continue;
            if ("NOT_CHECKED_IN".equals(statusNorm) && checkedIn) continue;

            String pName = str(row.get("participant_name"));
            String code = str(row.get("registration_code"));
            if (!qLower.isEmpty() && !pName.toLowerCase(Locale.ROOT).contains(qLower)
                    && !code.toLowerCase(Locale.ROOT).contains(qLower)
                    && !catName.toLowerCase(Locale.ROOT).contains(qLower)) {
                continue;
            }

            entries.add(new AttendanceEntryDto(
                    (UUID) row.get("registration_id"),
                    code,
                    catId,
                    catName,
                    pName.isBlank() ? code : pName,
                    regStatus,
                    checkedIn,
                    toInstant((Timestamp) row.get("checked_in_at")),
                    row.get("check_in_method") != null ? str(row.get("check_in_method")) : null,
                    row.get("verification_method") != null ? str(row.get("verification_method")) : null,
                    row.get("correction_reason") != null ? str(row.get("correction_reason")) : null,
                    ((Number) row.get("match_check_in_count")).intValue()
            ));
        }

        List<CategoryAttendanceDto> categoryStats = new ArrayList<>();
        for (Map.Entry<UUID, long[]> e : catCounters.entrySet()) {
            long tot = e.getValue()[0];
            long chk = e.getValue()[1];
            int pct = tot > 0 ? (int) Math.round((chk * 100.0) / tot) : 0;
            String[] meta = catMeta.get(e.getKey());
            categoryStats.add(new CategoryAttendanceDto(e.getKey(), meta[0], meta[1], tot, chk, tot - chk, pct));
        }

        long notCheckedIn = Math.max(0, totalRegistered - totalCheckedIn);
        int pct = totalRegistered > 0 ? (int) Math.round((totalCheckedIn * 100.0) / totalRegistered) : 0;
        boolean checkInEnabled = isTournamentCheckInEnabled(tournamentId);
        return new CheckInDashboardDto(tournamentId, checkInEnabled, totalRegistered, totalApproved, totalCheckedIn, notCheckedIn, pct, categoryStats, entries);
    }

    @Transactional
    public CheckInDashboardDto correctAttendance(
            UUID orgId,
            UUID tournamentId,
            UUID registrationId,
            UUID actorUserId,
            CorrectAttendanceRequest req
    ) {
        requireTournamentOwned(orgId, tournamentId);
        Map<String, Object> reg = jdbcTemplate.queryForMap(
                "SELECT id, category_id, status, registration_code FROM registrations WHERE id = ? AND tournament_id = ? AND organization_id = ?",
                registrationId, tournamentId, orgId
        );
        String action = req != null && req.action() != null ? req.action().trim().toUpperCase(Locale.ROOT) : "CHECK_IN";
        String reason = req != null && req.reason() != null && !req.reason().isBlank() ? req.reason().trim() : "Admin desk update";

        if ("UNDO_CHECK_IN".equals(action) || "REMOVE".equals(action)) {
            if (req == null || req.reason() == null || req.reason().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Correction reason is required when undoing attendance.");
            }
            jdbcTemplate.update("DELETE FROM check_in_records WHERE registration_id = ?", registrationId);
            auditService.record(orgId, actorUserId, "ATTENDANCE_CORRECTED_UNDO", "REGISTRATION", registrationId.toString(),
                    "{\"reason\":\"" + safeJson(reason) + "\"}");
        } else {
            if (!"APPROVED".equals(String.valueOf(reg.get("status")))) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Only APPROVED registrations can be checked in.");
            }
            Integer existing = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM check_in_records WHERE registration_id = ?", Integer.class, registrationId
            );
            if (existing == null || existing == 0) {
                jdbcTemplate.update(
                        """
                        INSERT INTO check_in_records (
                            id, registration_id, tournament_id, category_id, checked_in_by_user_id,
                            checked_in_at, notes, check_in_method, verification_method, correction_reason
                        ) VALUES (?, ?, ?, ?, ?, NOW(), ?, 'MANUAL', 'ADMIN_MANUAL', ?)
                        """,
                        UUID.randomUUID(), registrationId, tournamentId, reg.get("category_id"), actorUserId,
                        reason, reason
                );
            }
            if (req != null && req.matchId() != null) {
                recordMatchAttendance(orgId, tournamentId, req.matchId(), registrationId, null, "ADMIN_MANUAL", actorUserId, reason);
            }
            auditService.record(orgId, actorUserId, "ATTENDANCE_MANUAL_CHECKIN", "REGISTRATION", registrationId.toString(),
                    "{\"reason\":\"" + safeJson(reason) + "\"}");
        }
        return getDashboard(orgId, tournamentId, null, "ALL", "");
    }

    @Transactional(readOnly = true)
    public byte[] exportAttendance(UUID orgId, UUID tournamentId, UUID categoryId, String statusFilter, String query, String format) {
        CheckInDashboardDto dash = getDashboard(orgId, tournamentId, categoryId, statusFilter, query);
        List<String> headers = List.of(
                "Registration Code", "Participant", "Category", "Registration Status",
                "Checked In", "Checked-In At", "Check-In Method", "Verification Method", "Match Check-Ins", "Notes / Reason"
        );
        List<List<String>> rows = new ArrayList<>();
        for (AttendanceEntryDto e : dash.entries()) {
            rows.add(List.of(
                    e.registrationCode(),
                    e.participantName(),
                    e.categoryName(),
                    e.status(),
                    e.checkedIn() ? "YES" : "NO",
                    e.checkedInAt() != null ? e.checkedInAt().toString() : "",
                    e.checkInMethod() != null ? e.checkInMethod() : "",
                    e.verificationMethod() != null ? e.verificationMethod() : "",
                    String.valueOf(e.matchCheckInsCount()),
                    e.correctionReason() != null ? e.correctionReason() : ""
            ));
        }
        if ("CSV".equalsIgnoreCase(format)) {
            return buildCsv(headers, rows);
        }
        return buildXlsx(headers, rows);
    }

    // ------------------------------------------------------------------
    // PUBLIC QR CHECK-IN FLOW (PII-safe, rate-limited, verified)
    // ------------------------------------------------------------------

    @Transactional
    public PublicCheckInContextDto resolvePublicSession(String rawToken, boolean incrementScan) {
        SessionRecord session = findSessionByTokenOrThrow(rawToken);
        String block = evaluateSessionAccessBlock(session);
        if (block != null) {
            return new PublicCheckInContextDto(
                    false, block, session.tournamentName(), session.venueName(), session.city(),
                    session.scopeType(), session.title(), session.categoryId(), session.categoryName(),
                    session.matchId(), session.matchCode(), session.matchSummary(),
                    session.verificationMode(), session.startsAt(), session.closesAt(), session.expiresAt(), List.of()
            );
        }
        if (incrementScan) {
            jdbcTemplate.update("UPDATE check_in_sessions SET scan_count = scan_count + 1 WHERE id = ?", session.id());
        }
        List<PublicCategorySummary> cats = jdbcTemplate.query(
                "SELECT id, name, discipline FROM tournament_categories WHERE tournament_id = ? AND status = 'ACTIVE' ORDER BY sort_order ASC",
                (rs, idx) -> new PublicCategorySummary(rs.getObject("id", UUID.class), rs.getString("name"), rs.getString("discipline")),
                session.tournamentId()
        );
        return new PublicCheckInContextDto(
                true, null, session.tournamentName(), session.venueName(), session.city(),
                session.scopeType(), session.title(), session.categoryId(), session.categoryName(),
                session.matchId(), session.matchCode(), session.matchSummary(),
                session.verificationMode(), session.startsAt(), session.closesAt(), session.expiresAt(), cats
        );
    }

    @Transactional
    public RequestOtpResponse requestSelfCheckInOtp(String rawToken, RequestOtpRequest req) {
        SessionRecord session = findSessionByTokenOrThrow(rawToken);
        String block = evaluateSessionAccessBlock(session);
        if (block != null) {
            throw new ResponseStatusException(HttpStatus.GONE, block);
        }
        if (req == null || (isBlank(req.phone()) && isBlank(req.registrationCode()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter your registered mobile number or registration code.");
        }

        UUID effectiveCategoryId = session.categoryId() != null ? session.categoryId() : req.categoryId();
        MatchedRegistration match = findApprovedRegistrationForOtp(session, effectiveCategoryId, req.phone(), req.registrationCode());

        String otp = String.format(Locale.ROOT, "%06d", SECURE_RANDOM.nextInt(1_000_000));
        UUID challengeId = UUID.randomUUID();
        Instant expiresAt = Instant.now().plusSeconds(OTP_TTL_SECONDS);
        String contactHint = maskPhone(match.phone() != null ? match.phone() : match.email());

        jdbcTemplate.update(
                """
                INSERT INTO check_in_otp_challenges (id, session_id, registration_id, contact_hint, otp_hash, attempts, expires_at)
                VALUES (?, ?, ?, ?, ?, 0, ?)
                """,
                challengeId, session.id(), match.registrationId(), contactHint,
                TokenHashUtil.sha256Hex(otp), Timestamp.from(expiresAt)
        );
        String preview = environment.acceptsProfiles(Profiles.of("dev", "test")) ? otp : null;
        return new RequestOtpResponse(challengeId, contactHint, expiresAt, preview);
    }

    @Transactional
    public VerifySelfCheckInResponse verifyAndCheckIn(
            String rawToken,
            VerifySelfCheckInRequest req,
            AuthenticatedPrincipal principal
    ) {
        SessionRecord session = findSessionByTokenOrThrow(rawToken);
        String block = evaluateSessionAccessBlock(session);
        if (block != null) {
            throw new ResponseStatusException(HttpStatus.GONE, block);
        }
        if (req == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Verification payload is required.");
        }

        UUID effectiveCategoryId = session.categoryId() != null ? session.categoryId() : req.categoryId();
        String requestedMethod = req.method() != null ? req.method().trim().toUpperCase(Locale.ROOT) : "";

        MatchedRegistration matched;
        String verificationMethod;

        if ("MOBILE_OTP".equals(requestedMethod) || (req.challengeId() != null && !isBlank(req.otp()))) {
            matched = verifyByOtp(session, req.challengeId(), req.otp());
            verificationMethod = "MOBILE_OTP";
        } else if ("AUTHENTICATED_ACCOUNT".equals(requestedMethod) && principal != null) {
            matched = verifyByAuthenticatedPrincipal(session, effectiveCategoryId, principal);
            verificationMethod = "AUTHENTICATED_ACCOUNT";
        } else {
            if ("MOBILE_OTP".equals(session.verificationMode())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This check-in session requires mobile OTP verification.");
            }
            matched = verifyByRegistrationCodeAndContact(session, effectiveCategoryId, req.registrationCode(), req.contact());
            verificationMethod = "REG_CODE_CONTACT";
        }

        if ("MATCH".equals(session.scopeType()) && session.matchId() != null) {
            assertParticipantBelongsToMatch(session.matchId(), matched.registrationId());
        }

        Instant now = Instant.now();
        List<Map<String, Object>> existingVenue = jdbcTemplate.queryForList(
                "SELECT id, checked_in_at FROM check_in_records WHERE registration_id = ?",
                matched.registrationId()
        );
        boolean alreadyVenueCheckedIn = !existingVenue.isEmpty();
        Instant venueAt = alreadyVenueCheckedIn ? toInstant((Timestamp) existingVenue.get(0).get("checked_in_at")) : now;

        if (!alreadyVenueCheckedIn) {
            jdbcTemplate.update(
                    """
                    INSERT INTO check_in_records (
                        id, registration_id, tournament_id, category_id, check_in_session_id,
                        checked_in_by_user_id, checked_in_at, notes, check_in_method, verification_method
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    UUID.randomUUID(), matched.registrationId(), session.tournamentId(), matched.categoryId(),
                    session.id(), principal != null ? principal.userId() : null,
                    Timestamp.from(now),
                    "Self check-in via " + session.title(),
                    "MATCH".equals(session.scopeType()) ? "MATCH_QR_CHECKIN" : "QR_SELF_CHECKIN",
                    verificationMethod
            );
            auditService.record(
                    session.organizationId(),
                    principal != null ? principal.userId() : null,
                    "PLAYER_QR_SELF_CHECKED_IN",
                    "REGISTRATION",
                    matched.registrationId().toString(),
                    "{\"scope\":\"" + session.scopeType() + "\",\"method\":\"" + verificationMethod + "\"}"
            );
        }

        boolean alreadyCheckedIn = alreadyVenueCheckedIn;
        Instant effectiveTime = venueAt;

        if ("MATCH".equals(session.scopeType()) && session.matchId() != null) {
            List<Map<String, Object>> existingMatch = jdbcTemplate.queryForList(
                    "SELECT checked_in_at FROM match_check_in_records WHERE match_id = ? AND registration_id = ?",
                    session.matchId(), matched.registrationId()
            );
            if (!existingMatch.isEmpty()) {
                alreadyCheckedIn = true;
                effectiveTime = toInstant((Timestamp) existingMatch.get(0).get("checked_in_at"));
            } else {
                alreadyCheckedIn = false;
                effectiveTime = now;
                recordMatchAttendance(
                        session.organizationId(), session.tournamentId(), session.matchId(),
                        matched.registrationId(), session.id(), verificationMethod,
                        principal != null ? principal.userId() : null,
                        "QR Match Check-In"
                );
            }
        }

        String msg = alreadyCheckedIn
                ? "You are already checked in (" + effectiveTime + "). Duplicate check-in prevented."
                : ("MATCH".equals(session.scopeType())
                        ? "Checked in for Match " + session.matchCode() + "!"
                        : "Venue attendance confirmed for " + matched.participantName() + "!");

        return new VerifySelfCheckInResponse(
                true,
                alreadyCheckedIn,
                effectiveTime,
                matched.registrationCode(),
                matched.participantName(),
                matched.categoryName(),
                session.scopeType(),
                session.matchCode(),
                verificationMethod,
                msg
        );
    }

    private void recordMatchAttendance(
            UUID orgId, UUID tournamentId, UUID matchId, UUID registrationId,
            UUID sessionId, String verificationMethod, UUID actorUserId, String notes
    ) {
        jdbcTemplate.update(
                """
                INSERT INTO match_check_in_records (
                    id, organization_id, tournament_id, match_id, registration_id,
                    session_id, checked_in_at, verification_method, checked_in_by_user_id, notes
                ) VALUES (?, ?, ?, ?, ?, ?, NOW(), ?, ?, ?)
                ON CONFLICT (match_id, registration_id) DO NOTHING
                """,
                UUID.randomUUID(), orgId, tournamentId, matchId, registrationId, sessionId,
                verificationMethod, actorUserId, notes
        );
        eventPublisher.publishEvent(new MatchParticipantCheckedInEvent(orgId, tournamentId, matchId, registrationId, actorUserId));
    }

    private MatchedRegistration verifyByOtp(SessionRecord session, UUID challengeId, String otp) {
        if (challengeId == null || isBlank(otp)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "OTP challengeId and 6-digit code are required.");
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                """
                SELECT c.id, c.registration_id, c.otp_hash, c.attempts, c.expires_at, c.consumed_at
                FROM check_in_otp_challenges c
                WHERE c.id = ? AND c.session_id = ?
                """,
                challengeId, session.id()
        );
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "OTP challenge not found.");
        }
        Map<String, Object> c = rows.get(0);
        if (c.get("consumed_at") != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "OTP code has already been used.");
        }
        Instant exp = toInstant((Timestamp) c.get("expires_at"));
        if (exp != null && exp.isBefore(Instant.now())) {
            throw new ResponseStatusException(HttpStatus.GONE, "OTP code has expired. Please request a new code.");
        }
        int attempts = ((Number) c.get("attempts")).intValue();
        if (attempts >= OTP_MAX_ATTEMPTS) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Maximum OTP attempts exceeded. Please request a new OTP.");
        }
        String submittedHash = TokenHashUtil.sha256Hex(otp.trim());
        if (!submittedHash.equals(c.get("otp_hash"))) {
            jdbcTemplate.update("UPDATE check_in_otp_challenges SET attempts = attempts + 1 WHERE id = ?", challengeId);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid OTP code.");
        }
        jdbcTemplate.update("UPDATE check_in_otp_challenges SET consumed_at = NOW() WHERE id = ?", challengeId);
        UUID regId = (UUID) c.get("registration_id");
        return loadApprovedRegistrationById(session.tournamentId(), regId);
    }

    private MatchedRegistration verifyByRegistrationCodeAndContact(
            SessionRecord session, UUID categoryId, String regCode, String contact
    ) {
        if (isBlank(regCode) || isBlank(contact)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Registration code (REG-...) and registered mobile number or email are required for verification.");
        }
        String normCode = regCode.trim().toUpperCase(Locale.ROOT);
        List<MatchedRegistration> candidates = loadApprovedRegistrations(session.tournamentId(), categoryId).stream()
                .filter(m -> normCode.equalsIgnoreCase(m.registrationCode()))
                .toList();
        if (candidates.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No approved registration matches that code in this scope.");
        }
        String contactDigits = digitsOnly(contact);
        String contactEmail = contact.trim().toLowerCase(Locale.ROOT);
        for (MatchedRegistration cand : candidates) {
            boolean emailMatch = !contactEmail.isBlank() && cand.email() != null && contactEmail.equalsIgnoreCase(cand.email());
            boolean phoneMatch = contactDigits.length() >= 4 && cand.phoneDigits() != null
                    && (cand.phoneDigits().equals(contactDigits)
                            || cand.phoneDigits().endsWith(contactDigits)
                            || contactDigits.endsWith(cand.phoneDigits()));
            if (emailMatch || phoneMatch) {
                return cand;
            }
        }
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Verification failed: contact details do not match this registration.");
    }

    private MatchedRegistration verifyByAuthenticatedPrincipal(
            SessionRecord session, UUID categoryId, AuthenticatedPrincipal principal
    ) {
        String email = principal.email();
        if (isBlank(email)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Signed-in account email missing.");
        }
        return loadApprovedRegistrations(session.tournamentId(), categoryId).stream()
                .filter(m -> m.email() != null && email.equalsIgnoreCase(m.email()))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "No approved registration found for " + email + " in this tournament."));
    }

    private MatchedRegistration findApprovedRegistrationForOtp(
            SessionRecord session, UUID categoryId, String phone, String regCode
    ) {
        String phoneDigits = digitsOnly(phone);
        List<MatchedRegistration> list = loadApprovedRegistrations(session.tournamentId(), categoryId);
        for (MatchedRegistration m : list) {
            boolean codeOk = isBlank(regCode) || regCode.trim().equalsIgnoreCase(m.registrationCode());
            boolean phoneOk = phoneDigits.length() >= 6 && m.phoneDigits() != null
                    && (m.phoneDigits().endsWith(phoneDigits) || phoneDigits.endsWith(m.phoneDigits()));
            if ("MATCH".equals(session.scopeType()) && session.matchId() != null) {
                if (!isParticipantInMatch(session.matchId(), m.registrationId())) continue;
            }
            if (codeOk && (phoneOk || (!isBlank(regCode) && !isBlank(m.phone())))) {
                return m;
            }
        }
        throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No approved registration matched those details.");
    }

    private void assertParticipantBelongsToMatch(UUID matchId, UUID registrationId) {
        if (!isParticipantInMatch(matchId, registrationId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your registration is not assigned to this match.");
        }
    }

    private boolean isParticipantInMatch(UUID matchId, UUID registrationId) {
        Integer cnt = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM match_participants WHERE match_id = ? AND registration_id = ?",
                Integer.class, matchId, registrationId
        );
        return cnt != null && cnt > 0;
    }

    private record MatchedRegistration(
            UUID registrationId,
            UUID categoryId,
            String categoryName,
            String registrationCode,
            String participantName,
            String phone,
            String phoneDigits,
            String email
    ) {}

    private MatchedRegistration loadApprovedRegistrationById(UUID tournamentId, UUID regId) {
        return loadApprovedRegistrations(tournamentId, null).stream()
                .filter(m -> m.registrationId().equals(regId))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "Registration is not APPROVED."));
    }

    private List<MatchedRegistration> loadApprovedRegistrations(UUID tournamentId, UUID categoryId) {
        StringBuilder sql = new StringBuilder("""
                SELECT r.id AS registration_id, r.category_id, c.name AS category_name, r.registration_code,
                       COALESCE(t.display_name, STRING_AGG(p.full_name, ' / ' ORDER BY rp.created_at ASC)) AS participant_name,
                       MAX(p.phone) AS phone, MAX(p.email) AS email
                FROM registrations r
                JOIN tournament_categories c ON c.id = r.category_id
                LEFT JOIN teams t ON t.id = r.team_id
                LEFT JOIN registration_participants rp ON rp.registration_id = r.id AND rp.active_flag = TRUE
                LEFT JOIN players p ON p.id = rp.player_id
                WHERE r.tournament_id = ? AND r.status = 'APPROVED'
                """);
        List<Object> params = new ArrayList<>();
        params.add(tournamentId);
        if (categoryId != null) {
            sql.append(" AND r.category_id = ?");
            params.add(categoryId);
        }
        sql.append(" GROUP BY r.id, r.category_id, c.name, r.registration_code, t.display_name");
        return jdbcTemplate.query(sql.toString(), (rs, i) -> {
            String phone = rs.getString("phone");
            return new MatchedRegistration(
                    rs.getObject("registration_id", UUID.class),
                    rs.getObject("category_id", UUID.class),
                    rs.getString("category_name"),
                    rs.getString("registration_code"),
                    rs.getString("participant_name"),
                    phone,
                    digitsOnly(phone),
                    rs.getString("email")
            );
        }, params.toArray());
    }

    private record SessionRecord(
            UUID id,
            UUID organizationId,
            UUID tournamentId,
            String tournamentName,
            String tournamentStatus,
            String venueName,
            String city,
            UUID categoryId,
            String categoryName,
            UUID matchId,
            String matchCode,
            String matchSummary,
            String scopeType,
            String title,
            String verificationMode,
            boolean active,
            Instant startsAt,
            Instant closesAt,
            Instant expiresAt,
            Instant revokedAt
    ) {}

    private SessionRecord findSessionByTokenOrThrow(String rawToken) {
        if (isBlank(rawToken)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Check-in QR link is invalid.");
        }
        List<SessionRecord> rows = jdbcTemplate.query(
                """
                SELECT s.id, s.organization_id, s.tournament_id, t.name AS tournament_name, t.status AS tournament_status,
                       t.venue_name, t.city, s.category_id, c.name AS category_name, s.match_id, m.match_code,
                       s.scope_type, s.title, s.verification_mode, s.is_active, s.starts_at, s.closes_at, s.expires_at, s.revoked_at,
                       (SELECT STRING_AGG(mp.display_name, ' vs ' ORDER BY mp.slot_number ASC) FROM match_participants mp WHERE mp.match_id = s.match_id) AS match_summary
                FROM check_in_sessions s
                JOIN tournaments t ON t.id = s.tournament_id
                LEFT JOIN tournament_categories c ON c.id = s.category_id
                LEFT JOIN matches m ON m.id = s.match_id
                WHERE s.token = ?
                """,
                (rs, idx) -> new SessionRecord(
                        rs.getObject("id", UUID.class),
                        rs.getObject("organization_id", UUID.class),
                        rs.getObject("tournament_id", UUID.class),
                        rs.getString("tournament_name"),
                        rs.getString("tournament_status"),
                        rs.getString("venue_name"),
                        rs.getString("city"),
                        rs.getObject("category_id", UUID.class),
                        rs.getString("category_name"),
                        rs.getObject("match_id", UUID.class),
                        rs.getString("match_code"),
                        rs.getString("match_summary"),
                        rs.getString("scope_type"),
                        rs.getString("title"),
                        rs.getString("verification_mode"),
                        rs.getBoolean("is_active"),
                        toInstant(rs.getTimestamp("starts_at")),
                        toInstant(rs.getTimestamp("closes_at")),
                        toInstant(rs.getTimestamp("expires_at")),
                        toInstant(rs.getTimestamp("revoked_at"))
                ),
                rawToken.trim()
        );
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Check-in QR link does not exist.");
        }
        return rows.get(0);
    }

    private boolean isTournamentCheckInEnabled(UUID tournamentId) {
        Boolean enabled = jdbcTemplate.queryForObject(
                "SELECT check_in_enabled FROM tournaments WHERE id = ?",
                Boolean.class, tournamentId
        );
        return !Boolean.FALSE.equals(enabled);
    }

    private String evaluateSessionAccessBlock(SessionRecord s) {
        if (!isTournamentCheckInEnabled(s.tournamentId())) {
            return "QR Check-In is currently disabled for this tournament.";
        }
        if (s.revokedAt() != null) {
            return "This check-in QR code has been revoked by the tournament organizer.";
        }
        if (!s.active()) {
            return "This check-in session is currently paused.";
        }
        if ("DRAFT".equals(s.tournamentStatus()) || "CANCELLED".equals(s.tournamentStatus()) || "ARCHIVED".equals(s.tournamentStatus())) {
            return "Check-in is unavailable for this tournament.";
        }
        Instant now = Instant.now();
        if (s.startsAt() != null && s.startsAt().isAfter(now)) {
            return "Check-in opens at " + s.startsAt() + ".";
        }
        if (s.closesAt() != null && s.closesAt().isBefore(now)) {
            return "Check-in closed at " + s.closesAt() + ".";
        }
        if (s.expiresAt() != null && s.expiresAt().isBefore(now)) {
            return "This check-in QR code has expired.";
        }
        return null;
    }

    private CheckInSessionDto getSession(UUID orgId, UUID tournamentId, UUID sessionId) {
        List<CheckInSessionDto> rows = jdbcTemplate.query(
                """
                SELECT s.*, c.name AS category_name, m.match_code
                FROM check_in_sessions s
                LEFT JOIN tournament_categories c ON c.id = s.category_id
                LEFT JOIN matches m ON m.id = s.match_id
                WHERE s.id = ? AND s.organization_id = ? AND s.tournament_id = ? AND s.revoked_at IS NULL
                """,
                (rs, idx) -> mapSessionRow(rs),
                sessionId, orgId, tournamentId
        );
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Check-in session not found.");
        }
        return rows.get(0);
    }

    private CheckInSessionDto mapSessionRow(java.sql.ResultSet rs) throws java.sql.SQLException {
        String token = rs.getString("token");
        return new CheckInSessionDto(
                rs.getObject("id", UUID.class),
                rs.getObject("organization_id", UUID.class),
                rs.getObject("tournament_id", UUID.class),
                rs.getObject("category_id", UUID.class),
                rs.getString("category_name"),
                rs.getObject("match_id", UUID.class),
                rs.getString("match_code"),
                rs.getString("scope_type"),
                rs.getString("title"),
                token,
                "/p/check-in/" + token,
                rs.getString("verification_mode"),
                rs.getBoolean("is_active"),
                toInstant(rs.getTimestamp("starts_at")),
                toInstant(rs.getTimestamp("closes_at")),
                toInstant(rs.getTimestamp("expires_at")),
                toInstant(rs.getTimestamp("revoked_at")),
                rs.getLong("scan_count"),
                toInstant(rs.getTimestamp("created_at"))
        );
    }

    private byte[] buildCsv(List<String> headers, List<List<String>> rows) {
        StringBuilder sb = new StringBuilder();
        sb.append(csvLine(headers)).append('\n');
        for (List<String> row : rows) {
            sb.append(csvLine(row)).append('\n');
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private String csvLine(List<String> cells) {
        List<String> escaped = new ArrayList<>(cells.size());
        for (String c : cells) {
            String safe = sanitizeSpreadsheetValue(c);
            escaped.add("\"" + safe.replace("\"", "\"\"") + "\"");
        }
        return String.join(",", escaped);
    }

    private byte[] buildXlsx(List<String> headers, List<List<String>> rows) {
        try (XSSFWorkbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet("Attendance");
            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.size(); i++) {
                headerRow.createCell(i).setCellValue(sanitizeSpreadsheetValue(headers.get(i)));
            }
            for (int r = 0; r < rows.size(); r++) {
                Row row = sheet.createRow(r + 1);
                List<String> vals = rows.get(r);
                for (int c = 0; c < vals.size(); c++) {
                    row.createCell(c).setCellValue(sanitizeSpreadsheetValue(vals.get(c)));
                }
            }
            for (int i = 0; i < headers.size(); i++) {
                sheet.autoSizeColumn(i);
            }
            wb.write(out);
            return out.toByteArray();
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to generate attendance Excel export.");
        }
    }

    private String sanitizeSpreadsheetValue(String raw) {
        if (raw == null) return "";
        if (!raw.isEmpty() && "=+-@\t\r".indexOf(raw.charAt(0)) >= 0) {
            return "'" + raw;
        }
        return raw;
    }

    private void requireTournamentOwned(UUID orgId, UUID tournamentId) {
        Integer cnt = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM tournaments WHERE id = ? AND organization_id = ?",
                Integer.class, tournamentId, orgId
        );
        if (cnt == null || cnt == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found.");
        }
    }

    private void assertCategoryInTournament(UUID tournamentId, UUID categoryId) {
        Integer cnt = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM tournament_categories WHERE id = ? AND tournament_id = ?",
                Integer.class, categoryId, tournamentId
        );
        if (cnt == null || cnt == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Category does not belong to this tournament.");
        }
    }

    private UUID assertMatchInTournament(UUID tournamentId, UUID matchId) {
        List<UUID> cats = jdbcTemplate.queryForList(
                "SELECT category_id FROM matches WHERE id = ? AND tournament_id = ?",
                UUID.class, matchId, tournamentId
        );
        if (cats.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Match does not belong to this tournament.");
        }
        return cats.get(0);
    }

    private static String normalizeScope(String rawScope, UUID categoryId, UUID matchId) {
        if (rawScope != null && !rawScope.isBlank()) {
            String s = rawScope.trim().toUpperCase(Locale.ROOT);
            if (!List.of("TOURNAMENT", "CATEGORY", "MATCH").contains(s)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "scopeType must be TOURNAMENT, CATEGORY, or MATCH.");
            }
            return s;
        }
        if (matchId != null) return "MATCH";
        if (categoryId != null) return "CATEGORY";
        return "TOURNAMENT";
    }

    private static String normalizeVerificationMode(String rawMode) {
        if (rawMode == null || rawMode.isBlank()) return "FLEXIBLE";
        String m = rawMode.trim().toUpperCase(Locale.ROOT);
        if (!List.of("FLEXIBLE", "MOBILE_OTP", "REG_CODE_AND_CONTACT").contains(m)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported verificationMode.");
        }
        return m;
    }

    private static Timestamp toTs(Instant i) {
        return i == null ? null : Timestamp.from(i);
    }

    private static Instant toInstant(Timestamp ts) {
        return ts == null ? null : ts.toInstant();
    }

    private static String digitsOnly(String raw) {
        return raw == null ? "" : raw.replaceAll("[^0-9]", "");
    }

    private static String maskPhone(String contact) {
        if (contact == null || contact.length() < 4) return "****";
        return "******" + contact.substring(Math.max(0, contact.length() - 4));
    }

    private static boolean isBlank(String v) {
        return v == null || v.isBlank();
    }

    private static String str(Object o) {
        return o == null ? "" : o.toString();
    }

    private static String safeJson(String s) {
        return s.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
