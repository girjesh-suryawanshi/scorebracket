package com.tournamentos.matchops;

import com.tournamentos.audit.AuditService;
import com.tournamentos.courts.CourtService;
import com.tournamentos.shared.MatchParticipantCheckedInEvent;
import org.springframework.context.event.EventListener;
import com.tournamentos.draws.DrawService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class MatchOpsService {

    private static final Set<String> TERMINAL_STATES = Set.of(
            "COMPLETED", "WALKOVER", "RETIREMENT", "DISQUALIFICATION", "ABANDONMENT"
    );
    private static final Set<String> ACTIVE_COURT_STATES = Set.of("CALLED", "IN_WARMUP", "LIVE");

    private final MatchOperationRepository opsRepo;
    private final MatchIncidentRepository incidentRepo;
    private final MatchExceptionalOutcomeRepository outcomeRepo;
    private final DrawService drawService;
    private final CourtService courtService;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;
    private final SimpMessagingTemplate messagingTemplate;

    public MatchOpsService(
            MatchOperationRepository opsRepo,
            MatchIncidentRepository incidentRepo,
            MatchExceptionalOutcomeRepository outcomeRepo,
            DrawService drawService,
            CourtService courtService,
            AuditService auditService,
            JdbcTemplate jdbcTemplate,
            SimpMessagingTemplate messagingTemplate
    ) {
        this.opsRepo = opsRepo;
        this.incidentRepo = incidentRepo;
        this.outcomeRepo = outcomeRepo;
        this.drawService = drawService;
        this.courtService = courtService;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
        this.messagingTemplate = messagingTemplate;
    }

    public record OpsMatchDto(
            UUID matchId,
            String matchCode,
            String categoryCode,
            String categoryName,
            String discipline,
            String roundName,
            String matchStatus,
            String opsState,
            String player1Name,
            String player2Name,
            boolean player1CheckedIn,
            boolean player2CheckedIn,
            UUID courtId,
            String courtName,
            Instant scheduledStart,
            String umpireName,
            String scoreSummary,
            String delayReason,
            String notes,
            Instant calledAt,
            Instant warmupStartedAt,
            Instant liveStartedAt,
            Instant player1RestEndsAt,
            String player1RestingMatchCode,
            Instant player2RestEndsAt,
            String player2RestingMatchCode,
            String player1Phone,
            String player2Phone
    ) {}

    public record CourtOccupancyDto(
            UUID courtId,
            String courtName,
            String hallName,
            String courtStatus,
            UUID occupyingMatchId,
            String occupyingMatchCode,
            String occupyingState,
            String participantSummary
    ) {}

    public record IncidentDto(
            UUID id,
            UUID matchId,
            String matchCode,
            String incidentType,
            String severity,
            String description,
            Instant createdAt
    ) {}

    public record CommandCenterDto(
            UUID tournamentId,
            String tournamentName,
            int totalMatches,
            int queuedCount,
            int calledCount,
            int liveCount,
            int completedCount,
            int incidentCount,
            List<CourtOccupancyDto> courts,
            List<OpsMatchDto> matches,
            List<IncidentDto> incidents
    ) {}

    public record CheckInRequest(Boolean player1CheckedIn, Boolean player2CheckedIn) {}
    public record CallToCourtRequest(UUID courtId, String umpireName) {}
    public record DelayOrReassignRequest(UUID newCourtId, String delayReason, String notes) {}
    public record ExceptionalOutcomeRequest(String outcomeType, Integer winnerSlot, String reason) {}
    public record AddIncidentRequest(String incidentType, String severity, String description) {}

    @Transactional(readOnly = true)
    public CommandCenterDto getCommandCenter(UUID orgId, UUID tournamentId) {
        String tournamentName = requireTournamentName(orgId, tournamentId);
        List<CourtService.CourtDto> orgCourts = courtService.listCourtsByOrganization(orgId);

        Map<UUID, MatchOperationEntity> opsByMatch = new HashMap<>();
        opsRepo.findByTournamentIdAndOrganizationId(tournamentId, orgId).forEach(op -> opsByMatch.put(op.getMatchId(), op));

        Map<UUID, String> courtNames = new HashMap<>();
        orgCourts.forEach(c -> courtNames.put(c.id(), c.name()));

        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT m.id, m.match_code, c.code AS cat_code, c.name AS cat_name, c.discipline,
                       m.round_name, m.status AS match_status, m.score_summary,
                       ms.court_id AS sched_court_id, ms.scheduled_start,
                       ua.umpire_name
                FROM matches m
                JOIN tournament_categories c ON c.id = m.category_id
                LEFT JOIN match_schedules ms ON ms.match_id = m.id AND ms.status <> 'CANCELLED'
                LEFT JOIN umpire_assignments ua ON ua.match_id = m.id
                WHERE m.tournament_id = ? AND m.organization_id = ? AND m.is_bye = FALSE
                ORDER BY c.sort_order ASC, m.round_number ASC, m.match_order ASC
                """, tournamentId, orgId);

        int defaultRestMin = jdbcTemplate.queryForObject(
                "SELECT COALESCE(default_rest_minutes, 15) FROM tournaments WHERE id = ? AND organization_id = ?",
                Integer.class, tournamentId, orgId
        );

        Map<UUID, List<String>> slotNames = new HashMap<>();
        Map<UUID, List<UUID>> slotRegIds = new HashMap<>();
        jdbcTemplate.query("""
                SELECT mp.match_id, mp.slot_number, mp.display_name, mp.registration_id
                FROM match_participants mp
                JOIN matches m ON m.id = mp.match_id
                WHERE m.tournament_id = ? AND m.organization_id = ?
                ORDER BY mp.slot_number ASC
                """, rs -> {
            UUID mid = rs.getObject("match_id", UUID.class);
            slotNames.computeIfAbsent(mid, k -> new ArrayList<>()).add(rs.getString("display_name"));
            String regStr = rs.getString("registration_id");
            slotRegIds.computeIfAbsent(mid, k -> new ArrayList<>()).add(regStr != null ? UUID.fromString(regStr) : null);
        }, tournamentId, orgId);

        Map<UUID, String> phoneByReg = new HashMap<>();
        jdbcTemplate.query("""
                SELECT rp.registration_id, MAX(p.phone) AS phone
                FROM registration_participants rp
                JOIN registrations r ON r.id = rp.registration_id
                JOIN players p ON p.id = rp.player_id
                WHERE r.tournament_id = ? AND rp.active_flag = TRUE
                GROUP BY rp.registration_id
                """, rs -> {
            phoneByReg.put(rs.getObject("registration_id", UUID.class), rs.getString("phone"));
        }, tournamentId);

        // Compute latest finished match timestamp per player across the whole tournament
        record RestState(Instant restEndsAt, String matchCode) {}
        Map<UUID, RestState> restByReg = new HashMap<>();
        if (defaultRestMin > 0) {
            Instant now = Instant.now();
            Map<UUID, RestState> restByPlayer = new HashMap<>();
            jdbcTemplate.query("""
                    SELECT rp.player_id, m.match_code, COALESCE(ss.completed_at, m.completed_at) AS finished_at
                    FROM matches m
                    JOIN match_participants mp ON mp.match_id = m.id
                    JOIN registration_participants rp ON rp.registration_id = mp.registration_id AND rp.active_flag = TRUE
                    LEFT JOIN scoring_sessions ss ON ss.match_id = m.id
                    WHERE m.tournament_id = ? AND m.is_bye = FALSE
                      AND m.status IN ('COMPLETED', 'WALKOVER', 'RETIREMENT')
                      AND COALESCE(ss.completed_at, m.completed_at) IS NOT NULL
                    ORDER BY COALESCE(ss.completed_at, m.completed_at) DESC
                    """, rs -> {
                UUID playerId = rs.getObject("player_id", UUID.class);
                Instant finishedAt = rs.getTimestamp("finished_at").toInstant();
                Instant restEnds = finishedAt.plusSeconds(defaultRestMin * 60L);
                if (restEnds.isAfter(now)) {
                    RestState existing = restByPlayer.get(playerId);
                    if (existing == null || restEnds.isAfter(existing.restEndsAt())) {
                        restByPlayer.put(playerId, new RestState(restEnds, rs.getString("match_code")));
                    }
                }
            }, tournamentId);

            jdbcTemplate.query("""
                    SELECT rp.registration_id, rp.player_id
                    FROM registration_participants rp
                    JOIN registrations r ON r.id = rp.registration_id
                    WHERE r.tournament_id = ? AND rp.active_flag = TRUE
                    """, rs -> {
                UUID playerId = rs.getObject("player_id", UUID.class);
                RestState st = restByPlayer.get(playerId);
                if (st != null) {
                    UUID regId = rs.getObject("registration_id", UUID.class);
                    RestState prev = restByReg.get(regId);
                    if (prev == null || st.restEndsAt().isAfter(prev.restEndsAt())) {
                        restByReg.put(regId, st);
                    }
                }
            }, tournamentId);
        }

        List<OpsMatchDto> matches = new ArrayList<>();
        Map<UUID, OpsMatchDto> activeOccupantByCourt = new HashMap<>();
        Map<UUID, String> codeByMatch = new HashMap<>();
        int queued = 0, called = 0, live = 0, completed = 0;

        for (Map<String, Object> r : rows) {
            UUID mid = (UUID) r.get("id");
            String matchCode = (String) r.get("match_code");
            codeByMatch.put(mid, matchCode);
            String mStatus = (String) r.get("match_status");
            MatchOperationEntity op = opsByMatch.get(mid);

            String opsState = deriveOpsState(mStatus, op);
            if ("COMPLETED".equals(mStatus) || TERMINAL_STATES.contains(opsState)) {
                completed++;
            } else if ("LIVE".equals(opsState) || "IN_WARMUP".equals(opsState)) {
                live++;
            } else if ("CALLED".equals(opsState)) {
                called++;
            } else {
                queued++;
            }

            List<String> names = slotNames.getOrDefault(mid, List.of("TBD", "TBD"));
            String p1 = names.size() >= 1 ? names.get(0) : "TBD";
            String p2 = names.size() >= 2 ? names.get(1) : "TBD";

            UUID effectiveCourtId = op != null && op.getCourtId() != null ? op.getCourtId() : (UUID) r.get("sched_court_id");
            String effectiveCourtName = effectiveCourtId != null ? courtNames.get(effectiveCourtId) : null;
            Instant schedStart = r.get("scheduled_start") != null ? ((java.sql.Timestamp) r.get("scheduled_start")).toInstant() : null;

            UUID reg1 = slotRegIds.getOrDefault(mid, List.of()).size() >= 1 ? slotRegIds.get(mid).get(0) : null;
            UUID reg2 = slotRegIds.getOrDefault(mid, List.of()).size() >= 2 ? slotRegIds.get(mid).get(1) : null;
            var r1 = (!"COMPLETED".equals(mStatus) && reg1 != null) ? restByReg.get(reg1) : null;
            var r2 = (!"COMPLETED".equals(mStatus) && reg2 != null) ? restByReg.get(reg2) : null;

            OpsMatchDto dto = new OpsMatchDto(
                    mid, matchCode, (String) r.get("cat_code"), (String) r.get("cat_name"), (String) r.get("discipline"),
                    (String) r.get("round_name"), mStatus, opsState, p1, p2,
                    op != null && op.isPlayer1CheckedIn(), op != null && op.isPlayer2CheckedIn(),
                    effectiveCourtId, effectiveCourtName, schedStart, (String) r.get("umpire_name"),
                    (String) r.get("score_summary"), op != null ? op.getDelayReason() : null,
                    op != null ? op.getNotes() : null,
                    op != null ? op.getCalledAt() : null,
                    op != null ? op.getWarmupStartedAt() : null,
                    op != null ? op.getLiveStartedAt() : null,
                    r1 != null ? r1.restEndsAt() : null,
                    r1 != null ? r1.matchCode() : null,
                    r2 != null ? r2.restEndsAt() : null,
                    r2 != null ? r2.matchCode() : null,
                    reg1 != null ? phoneByReg.get(reg1) : null,
                    reg2 != null ? phoneByReg.get(reg2) : null
            );
            matches.add(dto);
            if (effectiveCourtId != null && ACTIVE_COURT_STATES.contains(opsState)) {
                activeOccupantByCourt.putIfAbsent(effectiveCourtId, dto);
            }
        }

        List<CourtOccupancyDto> courts = new ArrayList<>();
        for (CourtService.CourtDto c : orgCourts) {
            OpsMatchDto occ = activeOccupantByCourt.get(c.id());
            courts.add(new CourtOccupancyDto(
                    c.id(), c.name(), c.hallName(), c.status(),
                    occ != null ? occ.matchId() : null,
                    occ != null ? occ.matchCode() : null,
                    occ != null ? occ.opsState() : "IDLE",
                    occ != null ? occ.player1Name() + " vs " + occ.player2Name() : null
            ));
        }

        List<IncidentDto> incidents = incidentRepo.findByTournamentIdAndOrganizationIdOrderByCreatedAtDesc(tournamentId, orgId)
                .stream()
                .map(i -> new IncidentDto(i.getId(), i.getMatchId(), codeByMatch.getOrDefault(i.getMatchId(), "Match"),
                        i.getIncidentType(), i.getSeverity(), i.getDescription(), i.getCreatedAt()))
                .toList();

        return new CommandCenterDto(
                tournamentId, tournamentName, matches.size(), queued, called, live, completed, incidents.size(),
                courts, matches, incidents
        );
    }

    @Transactional
    public CommandCenterDto checkInPlayers(UUID orgId, UUID tournamentId, UUID matchId, UUID actorUserId, CheckInRequest req) {
        Map<String, Object> m = requireOwnedMatch(orgId, tournamentId, matchId);
        assertMutable(orgId, matchId, (String) m.get("status"));

        MatchOperationEntity op = getOrCreateOp(orgId, tournamentId, matchId);
        if (req.player1CheckedIn() != null) op.setPlayer1CheckedIn(req.player1CheckedIn());
        if (req.player2CheckedIn() != null) op.setPlayer2CheckedIn(req.player2CheckedIn());
        if ("QUEUED".equals(op.getOpsState()) && op.isPlayer1CheckedIn() && op.isPlayer2CheckedIn()) {
            op.setOpsState("CHECKED_IN");
        }
        op.setUpdatedAt(Instant.now());
        opsRepo.saveAndFlush(op);

        auditService.record(orgId, actorUserId, "MATCH_CHECK_IN", "Match", matchId.toString(),
                "{\"p1\":" + op.isPlayer1CheckedIn() + ",\"p2\":" + op.isPlayer2CheckedIn() + "}");
        return publishAndReturn(orgId, tournamentId);
    }

    @Transactional
    public CommandCenterDto callToCourt(UUID orgId, UUID tournamentId, UUID matchId, UUID actorUserId, CallToCourtRequest req) {
        Map<String, Object> m = requireOwnedMatch(orgId, tournamentId, matchId);
        assertMutable(orgId, matchId, (String) m.get("status"));

        if (req == null || req.courtId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "courtId is required.");
        }
        var court = courtService.requireCourt(orgId, req.courtId());
        if ("MAINTENANCE".equalsIgnoreCase(court.getStatus()) || "UNAVAILABLE".equalsIgnoreCase(court.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Court " + court.getName() + " is not available (" + court.getStatus() + ").");
        }

        // Prevent assigning a court already occupied by another CALLED / IN_WARMUP / LIVE match
        List<MatchOperationEntity> sameCourt = opsRepo.findByCourtIdAndOrganizationId(req.courtId(), orgId);
        for (MatchOperationEntity other : sameCourt) {
            if (!other.getMatchId().equals(matchId) && ACTIVE_COURT_STATES.contains(other.getOpsState())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Court " + court.getName() + " is already occupied (" + other.getOpsState() + ").");
            }
        }

        MatchOperationEntity op = getOrCreateOp(orgId, tournamentId, matchId);
        op.setCourtId(req.courtId());
        op.setOpsState("CALLED");
        op.setCalledAt(Instant.now());
        op.setDelayReason(null);
        op.setUpdatedAt(Instant.now());
        opsRepo.saveAndFlush(op);

        courtService.updateCourtStatus(orgId, req.courtId(), actorUserId, "IN_USE");
        if (req.umpireName() != null && !req.umpireName().isBlank()) {
            jdbcTemplate.update("""
                    INSERT INTO umpire_assignments (id, organization_id, tournament_id, match_id, umpire_name, assigned_at)
                    VALUES (gen_random_uuid(), ?, ?, ?, ?, NOW())
                    ON CONFLICT (match_id) DO UPDATE SET umpire_name = EXCLUDED.umpire_name, assigned_at = NOW()
                    """, orgId, tournamentId, matchId, req.umpireName().trim());
        }

        auditService.record(orgId, actorUserId, "MATCH_CALLED_TO_COURT", "Match", matchId.toString(),
                "{\"court\":\"" + court.getName() + "\"}");
        return publishAndReturn(orgId, tournamentId);
    }

    @Transactional
    public CommandCenterDto startWarmup(UUID orgId, UUID tournamentId, UUID matchId, UUID actorUserId) {
        Map<String, Object> m = requireOwnedMatch(orgId, tournamentId, matchId);
        assertMutable(orgId, matchId, (String) m.get("status"));

        MatchOperationEntity op = getOrCreateOp(orgId, tournamentId, matchId);
        if (!"CALLED".equals(op.getOpsState())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Match must be in CALLED state to start warmup.");
        }
        op.setOpsState("IN_WARMUP");
        op.setWarmupStartedAt(Instant.now());
        op.setUpdatedAt(Instant.now());
        opsRepo.saveAndFlush(op);
        auditService.record(orgId, actorUserId, "MATCH_WARMUP_STARTED", "Match", matchId.toString(), "{}");
        return publishAndReturn(orgId, tournamentId);
    }

    @Transactional
    public CommandCenterDto delayOrReassign(UUID orgId, UUID tournamentId, UUID matchId, UUID actorUserId, DelayOrReassignRequest req) {
        Map<String, Object> m = requireOwnedMatch(orgId, tournamentId, matchId);
        assertMutable(orgId, matchId, (String) m.get("status"));

        MatchOperationEntity op = getOrCreateOp(orgId, tournamentId, matchId);
        UUID oldCourtId = op.getCourtId();
        if (req.newCourtId() != null && !req.newCourtId().equals(oldCourtId)) {
            var newCourt = courtService.requireCourt(orgId, req.newCourtId());
            if ("MAINTENANCE".equalsIgnoreCase(newCourt.getStatus()) || "UNAVAILABLE".equalsIgnoreCase(newCourt.getStatus())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Target court is unavailable.");
            }
            for (MatchOperationEntity other : opsRepo.findByCourtIdAndOrganizationId(req.newCourtId(), orgId)) {
                if (!other.getMatchId().equals(matchId) && ACTIVE_COURT_STATES.contains(other.getOpsState())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Target court is currently occupied.");
                }
            }
            op.setCourtId(req.newCourtId());
            if (ACTIVE_COURT_STATES.contains(op.getOpsState())) {
                courtService.updateCourtStatus(orgId, req.newCourtId(), actorUserId, "IN_USE");
            }
        }
        if (req.delayReason() != null && !req.delayReason().isBlank()) {
            op.setDelayReason(req.delayReason().trim());
            if ("CALLED".equals(op.getOpsState()) || "QUEUED".equals(op.getOpsState())) {
                op.setOpsState("DELAYED");
            }
        }
        if (req.notes() != null) op.setNotes(req.notes());
        op.setUpdatedAt(Instant.now());
        opsRepo.saveAndFlush(op);

        if (oldCourtId != null && !oldCourtId.equals(op.getCourtId())) {
            releaseCourtIfIdle(orgId, oldCourtId, actorUserId);
        }
        auditService.record(orgId, actorUserId, "MATCH_DELAYED_OR_REASSIGNED", "Match", matchId.toString(),
                "{\"reason\":\"" + (req.delayReason() != null ? req.delayReason() : "") + "\"}");
        return publishAndReturn(orgId, tournamentId);
    }

    @Transactional
    public CommandCenterDto recordExceptionalOutcome(UUID orgId, UUID tournamentId, UUID matchId, UUID actorUserId, ExceptionalOutcomeRequest req) {
        Map<String, Object> m = requireOwnedMatch(orgId, tournamentId, matchId);
        assertMutable(orgId, matchId, (String) m.get("status"));

        String outcomeType = req != null && req.outcomeType() != null ? req.outcomeType().trim().toUpperCase() : "";
        if (!Set.of("WALKOVER", "RETIREMENT", "DISQUALIFICATION", "ABANDONMENT").contains(outcomeType)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported outcome type: " + outcomeType);
        }
        String reason = req.reason() != null && !req.reason().isBlank() ? req.reason().trim() : outcomeType;

        if (!"ABANDONMENT".equals(outcomeType) && (req.winnerSlot() == null || (req.winnerSlot() != 1 && req.winnerSlot() != 2))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "winnerSlot (1 or 2) is required for " + outcomeType);
        }

        MatchExceptionalOutcomeEntity ex = new MatchExceptionalOutcomeEntity();
        ex.setOrganizationId(orgId);
        ex.setMatchId(matchId);
        ex.setOutcomeType(outcomeType);
        ex.setWinnerSlot(req.winnerSlot());
        ex.setReason(reason);
        ex.setRecordedByUserId(actorUserId);
        outcomeRepo.saveAndFlush(ex);

        MatchOperationEntity op = getOrCreateOp(orgId, tournamentId, matchId);
        UUID prevCourt = op.getCourtId();
        op.setOpsState(outcomeType);
        op.setUpdatedAt(Instant.now());
        opsRepo.saveAndFlush(op);

        if ("ABANDONMENT".equals(outcomeType)) {
            jdbcTemplate.update("UPDATE matches SET status = 'ABANDONED', score_summary = ?, updated_at = NOW() WHERE id = ?",
                    "ABANDONED: " + reason, matchId);
        } else {
            drawService.advanceMatchWinner(orgId, matchId, req.winnerSlot(), outcomeType + " (" + reason + ")", actorUserId);
        }

        if (prevCourt != null) {
            releaseCourtIfIdle(orgId, prevCourt, actorUserId);
        }
        auditService.record(orgId, actorUserId, "MATCH_" + outcomeType, "Match", matchId.toString(), "{\"reason\":\"" + reason + "\"}");
        return publishAndReturn(orgId, tournamentId);
    }

    @Transactional
    public CommandCenterDto addIncident(UUID orgId, UUID tournamentId, UUID matchId, UUID actorUserId, AddIncidentRequest req) {
        requireOwnedMatch(orgId, tournamentId, matchId);
        if (req == null || req.description() == null || req.description().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Incident description is required.");
        }
        MatchIncidentEntity inc = new MatchIncidentEntity();
        inc.setOrganizationId(orgId);
        inc.setTournamentId(tournamentId);
        inc.setMatchId(matchId);
        inc.setIncidentType(req.incidentType() != null && !req.incidentType().isBlank() ? req.incidentType().trim().toUpperCase() : "OTHER");
        inc.setSeverity(req.severity() != null && !req.severity().isBlank() ? req.severity().trim().toUpperCase() : "WARNING");
        inc.setDescription(req.description().trim());
        inc.setRecordedByUserId(actorUserId);
        incidentRepo.saveAndFlush(inc);

        auditService.record(orgId, actorUserId, "MATCH_INCIDENT_RECORDED", "Match", matchId.toString(),
                "{\"type\":\"" + inc.getIncidentType() + "\"}");
        return publishAndReturn(orgId, tournamentId);
    }

    private void releaseCourtIfIdle(UUID orgId, UUID courtId, UUID actorUserId) {
        boolean stillOccupied = opsRepo.findByCourtIdAndOrganizationId(courtId, orgId).stream()
                .anyMatch(o -> ACTIVE_COURT_STATES.contains(o.getOpsState()));
        if (!stillOccupied) {
            courtService.updateCourtStatus(orgId, courtId, actorUserId, "AVAILABLE");
        }
    }

    private CommandCenterDto publishAndReturn(UUID orgId, UUID tournamentId) {
        CommandCenterDto board = getCommandCenter(orgId, tournamentId);
        messagingTemplate.convertAndSend("/topic/org/" + orgId + "/tournaments/" + tournamentId + "/operations", board);
        return board;
    }

    @EventListener
    @Transactional
    public void onMatchParticipantCheckedIn(MatchParticipantCheckedInEvent event) {
        List<Integer> slots = new ArrayList<>();
        jdbcTemplate.query("""
                SELECT slot_number, registration_id
                FROM match_participants
                WHERE match_id = ?
                ORDER BY slot_number ASC
                """, rs -> {
            UUID regId = rs.getObject("registration_id", UUID.class);
            if (regId != null && regId.equals(event.registrationId())) {
                slots.add(rs.getInt("slot_number"));
            }
        }, event.matchId());
        if (slots.isEmpty()) {
            return;
        }
        MatchOperationEntity op = getOrCreateOp(event.organizationId(), event.tournamentId(), event.matchId());
        for (int slot : slots) {
            if (slot == 1) op.setPlayer1CheckedIn(true);
            if (slot == 2) op.setPlayer2CheckedIn(true);
        }
        if ("QUEUED".equals(op.getOpsState()) && op.isPlayer1CheckedIn() && op.isPlayer2CheckedIn()) {
            op.setOpsState("CHECKED_IN");
        }
        op.setUpdatedAt(Instant.now());
        opsRepo.saveAndFlush(op);
    }

    private void assertMutable(UUID orgId, UUID matchId, String matchStatus) {
        if ("COMPLETED".equals(matchStatus) || "ABANDONED".equals(matchStatus)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Illegal transition: match is already " + matchStatus + ".");
        }
        opsRepo.findByMatchIdAndOrganizationId(matchId, orgId).ifPresent(op -> {
            if (TERMINAL_STATES.contains(op.getOpsState())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Illegal transition: match is already " + op.getOpsState() + ".");
            }
        });
    }

    private MatchOperationEntity getOrCreateOp(UUID orgId, UUID tournamentId, UUID matchId) {
        return opsRepo.findByMatchIdAndOrganizationId(matchId, orgId).orElseGet(() -> {
            MatchOperationEntity op = new MatchOperationEntity();
            op.setOrganizationId(orgId);
            op.setTournamentId(tournamentId);
            op.setMatchId(matchId);
            return op;
        });
    }

    private String deriveOpsState(String matchStatus, MatchOperationEntity op) {
        if ("COMPLETED".equals(matchStatus)) return op != null && TERMINAL_STATES.contains(op.getOpsState()) ? op.getOpsState() : "COMPLETED";
        if ("ABANDONED".equals(matchStatus)) return "ABANDONMENT";
        if ("LIVE".equals(matchStatus)) return "LIVE";
        return op != null ? op.getOpsState() : "QUEUED";
    }

    private String requireTournamentName(UUID orgId, UUID tournamentId) {
        List<String> names = jdbcTemplate.queryForList(
                "SELECT name FROM tournaments WHERE id = ? AND organization_id = ?", String.class, tournamentId, orgId);
        if (names.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found.");
        return names.get(0);
    }

    private Map<String, Object> requireOwnedMatch(UUID orgId, UUID tournamentId, UUID matchId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT id, status, is_bye FROM matches WHERE id = ? AND tournament_id = ? AND organization_id = ?",
                matchId, tournamentId, orgId);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found.");
        if (Boolean.TRUE.equals(rows.get(0).get("is_bye"))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "BYE matches do not accept court operations.");
        }
        return rows.get(0);
    }
}
