package com.tournamentos.scoring;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tournamentos.audit.AuditService;
import com.tournamentos.courts.CourtService;
import com.tournamentos.draws.DrawService;
import com.tournamentos.shared.PublicFileAssetHelper;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class ScoringService {

    private final ScoringSessionRepository sessionRepo;
    private final MatchGameRepository gameRepo;
    private final ScoringEventRepository eventRepo;
    private final OutboxEventRepository outboxRepo;
    private final DrawService drawService;
    private final CourtService courtService;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;
    private final SimpMessagingTemplate messagingTemplate;
    private final ScoringStreamService streamService;
    private final PublicFileAssetHelper fileAssetHelper;
    private final ObjectMapper objectMapper;
    private final TransactionTemplate txTemplate;

    public ScoringService(
            ScoringSessionRepository sessionRepo,
            MatchGameRepository gameRepo,
            ScoringEventRepository eventRepo,
            OutboxEventRepository outboxRepo,
            DrawService drawService,
            CourtService courtService,
            AuditService auditService,
            JdbcTemplate jdbcTemplate,
            SimpMessagingTemplate messagingTemplate,
            ScoringStreamService streamService,
            PublicFileAssetHelper fileAssetHelper,
            ObjectMapper objectMapper,
            PlatformTransactionManager txManager
    ) {
        this.sessionRepo = sessionRepo;
        this.gameRepo = gameRepo;
        this.eventRepo = eventRepo;
        this.outboxRepo = outboxRepo;
        this.drawService = drawService;
        this.courtService = courtService;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
        this.messagingTemplate = messagingTemplate;
        this.streamService = streamService;
        this.fileAssetHelper = fileAssetHelper;
        this.objectMapper = objectMapper;
        this.txTemplate = new TransactionTemplate(txManager);
    }

    public record GameScoreDto(int gameNumber, int side1Points, int side2Points, Integer winnerSlot) {}

    public record PlayerAvatarDto(UUID playerId, String fullName, String photoUrl) {}

    public record ScoringEventDto(
            UUID id,
            long sequenceNumber,
            String commandType,
            Integer side,
            int gameNumber,
            int side1Score,
            int side2Score,
            Instant createdAt
    ) {}

    public record ScoringSessionDto(
            UUID sessionId,
            UUID matchId,
            UUID tournamentId,
            String tournamentSlug,
            String matchCode,
            String categoryCode,
            String categoryName,
            String roundName,
            UUID courtId,
            String courtName,
            String player1Name,
            String player2Name,
            boolean doubles,
            long version,
            int bestOfGames,
            int pointsToWin,
            int capPoints,
            boolean winByTwo,
            int intervalAtPoints,
            int currentGame,
            int servingSide,
            int serverMemberIndex,
            int receiverMemberIndex,
            String serviceCourtSide,
            boolean intervalActive,
            boolean deuce,
            boolean gamePoint,
            int shuttlesUsed,
            String status,
            Integer winnerSlot,
            String scoreSummary,
            UUID scorerUserId,
            List<GameScoreDto> games,
            List<ScoringEventDto> recentEvents,
            List<PlayerAvatarDto> side1Players,
            List<PlayerAvatarDto> side2Players
    ) {}

    public record LiveOverviewDto(
            UUID tournamentId,
            String tournamentName,
            List<ScoringSessionDto> liveMatches,
            List<Map<String, Object>> readyMatches
    ) {}

    public record ScoreCommandRequest(
            UUID clientEventId,
            Long expectedVersion,
            String commandType,
            Integer side,
            String reason
    ) {}

    @Transactional(readOnly = true)
    public LiveOverviewDto getTournamentScoringOverview(UUID orgId, UUID tournamentId) {
        List<Map<String, Object>> tRows = jdbcTemplate.queryForList(
                "SELECT name FROM tournaments WHERE id = ? AND organization_id = ?", tournamentId, orgId);
        if (tRows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found.");

        List<ScoringSessionEntity> sessions = sessionRepo.findByTournamentIdAndOrganizationIdOrderByUpdatedAtDesc(tournamentId, orgId);
        List<ScoringSessionDto> sessionDtos = sessions.stream().map(s -> buildDto(orgId, s)).toList();

        List<Map<String, Object>> readyRows = jdbcTemplate.queryForList("""
                SELECT m.id AS match_id, m.match_code, c.code AS category_code, m.round_name, m.status
                FROM matches m
                JOIN tournament_categories c ON c.id = m.category_id
                LEFT JOIN scoring_sessions ss ON ss.match_id = m.id
                WHERE m.tournament_id = ? AND m.organization_id = ? AND m.is_bye = FALSE
                  AND ss.id IS NULL AND m.status IN ('READY', 'PENDING', 'LIVE')
                ORDER BY c.sort_order ASC, m.round_number ASC, m.match_order ASC
                """, tournamentId, orgId);

        Map<UUID, List<String>> participants = new HashMap<>();
        jdbcTemplate.query("""
                SELECT mp.match_id, mp.display_name
                FROM match_participants mp
                JOIN matches m ON m.id = mp.match_id
                WHERE m.tournament_id = ? AND m.organization_id = ?
                ORDER BY mp.slot_number ASC
                """, rs -> {
            UUID mid = rs.getObject("match_id", UUID.class);
            participants.computeIfAbsent(mid, k -> new ArrayList<>()).add(rs.getString("display_name"));
        }, tournamentId, orgId);

        Map<UUID, Map<Integer, List<PlayerAvatarDto>>> sideAvatarsByMatch = loadSidePlayersForTournament(orgId, tournamentId);

        List<Map<String, Object>> enrichedReady = new ArrayList<>();
        for (Map<String, Object> r : readyRows) {
            UUID mid = (UUID) r.get("match_id");
            List<String> p = participants.getOrDefault(mid, List.of("TBD", "TBD"));
            Map<Integer, List<PlayerAvatarDto>> matchSides = sideAvatarsByMatch.getOrDefault(mid, Map.of());
            Map<String, Object> copy = new HashMap<>(r);
            copy.put("player1Name", p.size() >= 1 ? p.get(0) : "TBD");
            copy.put("player2Name", p.size() >= 2 ? p.get(1) : "TBD");
            copy.put("side1Players", matchSides.getOrDefault(1, List.of()));
            copy.put("side2Players", matchSides.getOrDefault(2, List.of()));
            enrichedReady.add(copy);
        }

        return new LiveOverviewDto(tournamentId, (String) tRows.get(0).get("name"), sessionDtos, enrichedReady);
    }

    @Transactional
    public ScoringSessionDto startOrGetSession(UUID orgId, UUID matchId, UUID actorUserId) {
        ScoringSessionEntity existing = sessionRepo.findByMatchIdAndOrganizationId(matchId, orgId).orElse(null);
        if (existing != null) {
            return buildDto(orgId, existing);
        }

        List<Map<String, Object>> mRows = jdbcTemplate.queryForList("""
                SELECT m.id, m.tournament_id, m.category_id, m.status, m.is_bye,
                       c.match_format,
                       COALESCE(crs.best_of_games, 3) AS best_of_games,
                       COALESCE(crs.points_to_win, 21) AS points_to_win,
                       COALESCE(crs.cap_points, 30) AS cap_points,
                       COALESCE(crs.win_by_two, TRUE) AS win_by_two
                FROM matches m
                JOIN tournament_categories c ON c.id = m.category_id
                LEFT JOIN category_rule_sets crs ON crs.category_id = c.id
                WHERE m.id = ? AND m.organization_id = ?
                """, matchId, orgId);
        if (mRows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found.");
        Map<String, Object> m = mRows.get(0);
        if (Boolean.TRUE.equals(m.get("is_bye"))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot start live scoring for BYE match.");
        }

        ScoringSessionEntity s = new ScoringSessionEntity();
        s.setOrganizationId(orgId);
        s.setTournamentId((UUID) m.get("tournament_id"));
        s.setMatchId(matchId);
        s.setScorerUserId(actorUserId);
        s.setVersion(0);
        s.setBestOfGames(((Number) m.get("best_of_games")).intValue());
        int ptsToWin = ((Number) m.get("points_to_win")).intValue();
        s.setPointsToWin(ptsToWin);
        s.setCapPoints(((Number) m.get("cap_points")).intValue());
        s.setWinByTwo(Boolean.TRUE.equals(m.get("win_by_two")));
        s.setIntervalAtPoints(ptsToWin == 15 ? 8 : 11);
        s.setDoubles("DOUBLES".equalsIgnoreCase(String.valueOf(m.get("match_format"))));
        s.setStatus("IN_PROGRESS");
        ScoringSessionEntity saved = sessionRepo.saveAndFlush(s);

        MatchGameEntity g1 = new MatchGameEntity();
        g1.setMatchId(matchId);
        g1.setGameNumber(1);
        g1.setSide1Points(0);
        g1.setSide2Points(0);
        gameRepo.saveAndFlush(g1);

        jdbcTemplate.update("UPDATE matches SET status = 'LIVE', updated_at = NOW() WHERE id = ?", matchId);
        jdbcTemplate.update("""
                INSERT INTO match_operations (id, organization_id, tournament_id, match_id, ops_state, live_started_at, updated_at)
                VALUES (gen_random_uuid(), ?, ?, ?, 'LIVE', NOW(), NOW())
                ON CONFLICT (match_id) DO UPDATE SET ops_state = 'LIVE', live_started_at = COALESCE(match_operations.live_started_at, NOW()), updated_at = NOW()
                """, orgId, saved.getTournamentId(), matchId);

        auditService.record(orgId, actorUserId, "SCORING_SESSION_STARTED", "Match", matchId.toString(), "{}");
        ScoringSessionDto dto = buildDto(orgId, saved);
        emitOutboxAndBroadcast(dto);
        return dto;
    }

    @Transactional(readOnly = true)
    public ScoringSessionDto getSession(UUID orgId, UUID matchId) {
        ScoringSessionEntity s = sessionRepo.findByMatchIdAndOrganizationId(matchId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Scoring session not found."));
        return buildDto(orgId, s);
    }

    @Transactional(readOnly = true)
    public ScoringSessionDto getCourtDisplay(UUID orgId, UUID courtId) {
        List<UUID> matchIds = jdbcTemplate.queryForList("""
                SELECT ss.match_id
                FROM scoring_sessions ss
                LEFT JOIN match_operations mo ON mo.match_id = ss.match_id
                LEFT JOIN match_schedules ms ON ms.match_id = ss.match_id AND ms.status <> 'CANCELLED'
                WHERE ss.organization_id = ?
                  AND (mo.court_id = ? OR ms.court_id = ?)
                ORDER BY CASE WHEN ss.status = 'IN_PROGRESS' THEN 0 ELSE 1 END, ss.updated_at DESC
                LIMIT 1
                """, UUID.class, orgId, courtId, courtId);
        if (matchIds.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No active scoreboard on court.");
        }
        return getSession(orgId, matchIds.get(0));
    }

    @Transactional
    public ScoringSessionDto acquireOrHandoffLock(UUID orgId, UUID matchId, UUID actorUserId) {
        ScoringSessionEntity s = sessionRepo.findByMatchIdAndOrganizationId(matchId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Scoring session not found."));
        s.setScorerUserId(actorUserId);
        s.setUpdatedAt(Instant.now());
        sessionRepo.saveAndFlush(s);
        auditService.record(orgId, actorUserId, "SCORER_LOCK_ACQUIRED", "Match", matchId.toString(), "{}");
        return buildDto(orgId, s);
    }

    public ScoringSessionDto applyCommand(UUID orgId, UUID matchId, UUID actorUserId, ScoreCommandRequest req) {
        if (req == null || req.clientEventId() == null || req.expectedVersion() == null || req.commandType() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "clientEventId, expectedVersion, and commandType are required.");
        }

        ScoringSessionDto dto = txTemplate.execute(status -> {
            // 1. Idempotency check BEFORE version check: duplicate clientEventId returns current snapshot
            if (eventRepo.findByMatchIdAndClientEventId(matchId, req.clientEventId()).isPresent()) {
                ScoringSessionEntity cur = sessionRepo.findByMatchIdAndOrganizationId(matchId, orgId)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found."));
                return buildDto(orgId, cur);
            }

            // 2. Lock row pessimistically for atomic sequence + optimistic version enforcement
            jdbcTemplate.queryForList("SELECT id FROM scoring_sessions WHERE match_id = ? AND organization_id = ? FOR UPDATE", matchId, orgId);
            ScoringSessionEntity s = sessionRepo.findByMatchIdAndOrganizationId(matchId, orgId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Scoring session not found."));

            if (s.getVersion() != req.expectedVersion()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Stale scoring version (expected " + req.expectedVersion() + ", current " + s.getVersion() + ").");
            }

            List<MatchGameEntity> gameEntities = gameRepo.findByMatchIdOrderByGameNumberAsc(matchId);
            String cmd = req.commandType().trim().toUpperCase();
            BadmintonMatchStateMachine.RuleSpec rule = new BadmintonMatchStateMachine.RuleSpec(
                    s.getBestOfGames(), s.getPointsToWin(), s.getCapPoints(), s.isWinByTwo(), s.getIntervalAtPoints(), s.isDoubles()
            );

            switch (cmd) {
                case "POINT" -> {
                    if (req.side() == null || (req.side() != 1 && req.side() != 2)) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "side must be 1 or 2.");
                    }
                    if (!"IN_PROGRESS".equals(s.getStatus())) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "Match is already finished.");
                    }
                    List<BadmintonMatchStateMachine.GameState> gs = gameEntities.stream()
                            .map(g -> new BadmintonMatchStateMachine.GameState(g.getGameNumber(), g.getSide1Points(), g.getSide2Points(), g.getWinnerSlot()))
                            .toList();
                    BadmintonMatchStateMachine.MatchSnapshot snap = new BadmintonMatchStateMachine.MatchSnapshot(
                            s.getCurrentGame(), s.getServingSide(), s.getServerMemberIndex(),
                            s.getReceiverMemberIndex(), s.isIntervalActive(), s.getStatus(), s.getWinnerSlot(), gs
                    );
                    BadmintonMatchStateMachine.MatchSnapshot next = BadmintonMatchStateMachine.awardPoint(snap, req.side(), rule);
                    syncGames(matchId, gameEntities, next);
                    applySnapshotToSession(s, next);
                }
                case "UNDO" -> {
                    if (!"IN_PROGRESS".equals(s.getStatus())) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot undo completed match.");
                    }
                    MatchGameEntity curGame = gameRepo.findByMatchIdAndGameNumber(matchId, s.getCurrentGame())
                            .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "No active game."));
                    List<ScoringEventEntity> history = eventRepo.findByMatchIdOrderBySequenceNumberAsc(matchId);
                    ScoringEventEntity lastPoint = null;
                    for (int i = history.size() - 1; i >= 0; i--) {
                        ScoringEventEntity e = history.get(i);
                        if ("POINT".equals(e.getCommandType()) && e.getGameNumber() == s.getCurrentGame()) {
                            lastPoint = e;
                            break;
                        }
                    }
                    if (lastPoint == null || (curGame.getSide1Points() == 0 && curGame.getSide2Points() == 0)) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "Nothing to undo in current game.");
                    }
                    if (Integer.valueOf(1).equals(lastPoint.getSide()) && curGame.getSide1Points() > 0) {
                        curGame.setSide1Points(curGame.getSide1Points() - 1);
                    } else if (Integer.valueOf(2).equals(lastPoint.getSide()) && curGame.getSide2Points() > 0) {
                        curGame.setSide2Points(curGame.getSide2Points() - 1);
                    }
                    curGame.setWinnerSlot(null);
                    curGame.setCompletedAt(null);
                    gameRepo.saveAndFlush(curGame);
                    s.setIntervalActive(false);
                }
                case "SWAP_SERVER" -> {
                    if (!"IN_PROGRESS".equals(s.getStatus())) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "Match is already finished.");
                    }
                    s.setServingSide(s.getServingSide() == 1 ? 2 : 1);
                }
                case "RESUME_INTERVAL" -> s.setIntervalActive(false);
                case "RETIRE" -> {
                    if (!"IN_PROGRESS".equals(s.getStatus())) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "Match is already finished.");
                    }
                    if (req.side() == null || (req.side() != 1 && req.side() != 2)) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Advancing winner side (1 or 2) required for retirement.");
                    }
                    s.setStatus("RETIRED");
                    s.setWinnerSlot(req.side());
                    s.setCompletedAt(Instant.now());
                }
                default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown commandType: " + cmd);
            }

            long nextSeq = s.getVersion() + 1;
            s.setVersion(nextSeq);
            s.setUpdatedAt(Instant.now());
            sessionRepo.saveAndFlush(s);

            MatchGameEntity latestCur = gameRepo.findByMatchIdAndGameNumber(matchId, s.getCurrentGame())
                    .orElse(gameEntities.get(gameEntities.size() - 1));

            ScoringEventEntity ev = new ScoringEventEntity();
            ev.setOrganizationId(orgId);
            ev.setMatchId(matchId);
            ev.setScoringSessionId(s.getId());
            ev.setClientEventId(req.clientEventId());
            ev.setSequenceNumber(nextSeq);
            ev.setCommandType(cmd);
            ev.setSide(req.side());
            ev.setGameNumber(latestCur.getGameNumber());
            ev.setSide1Score(latestCur.getSide1Points());
            ev.setSide2Score(latestCur.getSide2Points());
            ev.setServingSide(s.getServingSide());
            ev.setServerMemberIndex(s.getServerMemberIndex());
            ev.setReceiverMemberIndex(s.getReceiverMemberIndex());
            ev.setActorUserId(actorUserId);
            ev.setPayloadJson(req.reason() != null ? "{\"reason\":\"" + req.reason() + "\"}" : "{}");
            eventRepo.saveAndFlush(ev);

            if (("COMPLETED".equals(s.getStatus()) || "RETIRED".equals(s.getStatus())) && s.getWinnerSlot() != null) {
                String summary = formatScoreSummary(gameRepo.findByMatchIdOrderByGameNumberAsc(matchId));
                if ("RETIRED".equals(s.getStatus())) {
                    summary = summary + " (RET)";
                }
                drawService.advanceMatchWinner(orgId, matchId, s.getWinnerSlot(), summary, actorUserId);
                jdbcTemplate.update("UPDATE match_operations SET ops_state = ?, updated_at = NOW() WHERE match_id = ?",
                        "RETIRED".equals(s.getStatus()) ? "RETIREMENT" : "COMPLETED", matchId);
                releaseCourtIfOccupied(orgId, matchId, actorUserId);
            }

            ScoringSessionDto result = buildDto(orgId, s);
            persistOutbox(orgId, s.getMatchId(), nextSeq, result);
            return result;
        });

        emitOutboxAndBroadcast(dto);
        return dto;
    }

    private void syncGames(UUID matchId, List<MatchGameEntity> entities, BadmintonMatchStateMachine.MatchSnapshot next) {
        Map<Integer, MatchGameEntity> byNum = new HashMap<>();
        entities.forEach(e -> byNum.put(e.getGameNumber(), e));
        Instant now = Instant.now();
        for (var gs : next.games()) {
            MatchGameEntity e = byNum.get(gs.gameNumber());
            if (e == null) {
                e = new MatchGameEntity();
                e.setMatchId(matchId);
                e.setGameNumber(gs.gameNumber());
            }
            e.setSide1Points(gs.side1Points());
            e.setSide2Points(gs.side2Points());
            e.setWinnerSlot(gs.winnerSlot());
            if (gs.winnerSlot() != null && e.getCompletedAt() == null) {
                e.setCompletedAt(now);
            }
            gameRepo.saveAndFlush(e);
        }
    }

    private void applySnapshotToSession(ScoringSessionEntity s, BadmintonMatchStateMachine.MatchSnapshot next) {
        s.setCurrentGame(next.currentGame());
        s.setServingSide(next.servingSide());
        s.setServerMemberIndex(next.serverMemberIndex());
        s.setReceiverMemberIndex(next.receiverMemberIndex());
        s.setIntervalActive(next.intervalActive());
        s.setStatus(next.status());
        s.setWinnerSlot(next.winnerSlot());
        if ("COMPLETED".equals(next.status())) {
            s.setCompletedAt(Instant.now());
        }
    }

    private void releaseCourtIfOccupied(UUID orgId, UUID matchId, UUID actorUserId) {
        List<UUID> courtIds = jdbcTemplate.queryForList(
                "SELECT court_id FROM match_operations WHERE match_id = ? AND court_id IS NOT NULL", UUID.class, matchId);
        for (UUID cid : courtIds) {
            Integer activeOthers = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM match_operations WHERE court_id = ? AND match_id <> ? AND ops_state IN ('CALLED', 'IN_WARMUP', 'LIVE')",
                    Integer.class, cid, matchId);
            if (activeOthers == null || activeOthers == 0) {
                courtService.updateCourtStatus(orgId, cid, actorUserId, "AVAILABLE");
            }
        }
    }

    private void persistOutbox(UUID orgId, UUID matchId, long seq, ScoringSessionDto dto) {
        try {
            OutboxEventEntity out = new OutboxEventEntity();
            out.setOrganizationId(orgId);
            out.setAggregateType("SCORING_SESSION");
            out.setAggregateId(matchId);
            out.setTopic("/topic/org/" + orgId + "/matches/" + matchId + "/scoring");
            out.setSequenceNumber(seq);
            out.setPayloadJson(objectMapper.writeValueAsString(dto));
            out.setPublishedAt(Instant.now());
            outboxRepo.saveAndFlush(out);
        } catch (Exception ignored) {
        }
    }

    private void emitOutboxAndBroadcast(ScoringSessionDto dto) {
        if (dto == null) return;
        messagingTemplate.convertAndSend("/topic/org/" + dto.tournamentId() + "/live-board", dto);
        messagingTemplate.convertAndSend("/topic/org/" + dto.matchId() + "/scoring", dto);
        // Primary spec topic
        jdbcTemplate.query("SELECT organization_id FROM tournaments WHERE id = ?", rs -> {
            UUID oid = rs.getObject("organization_id", UUID.class);
            messagingTemplate.convertAndSend("/topic/org/" + oid + "/matches/" + dto.matchId() + "/scoring", dto);
            if (dto.courtId() != null) {
                messagingTemplate.convertAndSend("/topic/org/" + oid + "/courts/" + dto.courtId() + "/display", dto);
            }
        }, dto.tournamentId());
        if (dto.tournamentSlug() != null) {
            messagingTemplate.convertAndSend("/topic/public/tournaments/" + dto.tournamentSlug() + "/live-stream", dto);
            streamService.broadcastSlug(dto.tournamentSlug(), dto);
        }
    }

    private ScoringSessionDto buildDto(UUID orgId, ScoringSessionEntity s) {
        Map<String, Object> info = jdbcTemplate.queryForMap("""
                SELECT m.match_code, m.round_name, m.score_summary, c.code AS cat_code, c.name AS cat_name,
                       t.slug AS t_slug,
                       COALESCE(mo.court_id, ms.court_id) AS court_id,
                       ct.name AS court_name
                FROM matches m
                JOIN tournament_categories c ON c.id = m.category_id
                JOIN tournaments t ON t.id = m.tournament_id
                LEFT JOIN match_operations mo ON mo.match_id = m.id
                LEFT JOIN match_schedules ms ON ms.match_id = m.id AND ms.status <> 'CANCELLED'
                LEFT JOIN courts ct ON ct.id = COALESCE(mo.court_id, ms.court_id)
                WHERE m.id = ? AND m.organization_id = ?
                """, s.getMatchId(), orgId);

        List<String> names = jdbcTemplate.queryForList(
                "SELECT display_name FROM match_participants WHERE match_id = ? ORDER BY slot_number ASC",
                String.class, s.getMatchId());
        String p1 = names.size() >= 1 ? names.get(0) : "Player 1";
        String p2 = names.size() >= 2 ? names.get(1) : "Player 2";

        List<MatchGameEntity> games = gameRepo.findByMatchIdOrderByGameNumberAsc(s.getMatchId());
        List<GameScoreDto> gameDtos = games.stream()
                .map(g -> new GameScoreDto(g.getGameNumber(), g.getSide1Points(), g.getSide2Points(), g.getWinnerSlot()))
                .toList();

        GameScoreDto cur = gameDtos.stream()
                .filter(g -> g.gameNumber() == s.getCurrentGame())
                .findFirst()
                .orElse(gameDtos.isEmpty() ? new GameScoreDto(1, 0, 0, null) : gameDtos.get(0));

        BadmintonMatchStateMachine.RuleSpec rule = new BadmintonMatchStateMachine.RuleSpec(
                s.getBestOfGames(), s.getPointsToWin(), s.getCapPoints(), s.isWinByTwo(), s.getIntervalAtPoints(), s.isDoubles()
        );
        int serverPts = (s.getServingSide() == 1) ? cur.side1Points() : cur.side2Points();
        boolean deuce = BadmintonMatchStateMachine.isDeuce(cur.side1Points(), cur.side2Points(), rule);
        boolean gp = "IN_PROGRESS".equals(s.getStatus())
                && BadmintonMatchStateMachine.isGamePoint(cur.side1Points(), cur.side2Points(), rule);

        List<ScoringEventEntity> allEv = eventRepo.findByMatchIdOrderBySequenceNumberAsc(s.getMatchId());
        int from = Math.max(0, allEv.size() - 15);
        List<ScoringEventDto> recent = new ArrayList<>();
        for (int i = allEv.size() - 1; i >= from; i--) {
            ScoringEventEntity e = allEv.get(i);
            recent.add(new ScoringEventDto(e.getId(), e.getSequenceNumber(), e.getCommandType(), e.getSide(),
                    e.getGameNumber(), e.getSide1Score(), e.getSide2Score(), e.getCreatedAt()));
        }

        String summary = info.get("score_summary") != null ? (String) info.get("score_summary") : formatScoreSummary(games);
        Map<Integer, List<PlayerAvatarDto>> sides = loadSidePlayersForMatch(orgId, s.getMatchId(), p1, p2);

        return new ScoringSessionDto(
                s.getId(), s.getMatchId(), s.getTournamentId(), (String) info.get("t_slug"),
                (String) info.get("match_code"), (String) info.get("cat_code"), (String) info.get("cat_name"),
                (String) info.get("round_name"), (UUID) info.get("court_id"), (String) info.get("court_name"),
                p1, p2, s.isDoubles(), s.getVersion(), s.getBestOfGames(), s.getPointsToWin(), s.getCapPoints(),
                s.isWinByTwo(), s.getIntervalAtPoints(), s.getCurrentGame(), s.getServingSide(),
                s.getServerMemberIndex(), s.getReceiverMemberIndex(), BadmintonMatchStateMachine.courtSide(serverPts),
                s.isIntervalActive(), deuce, gp, s.getShuttlesUsed(), s.getStatus(), s.getWinnerSlot(), summary, s.getScorerUserId(),
                gameDtos, recent,
                sides.getOrDefault(1, List.of()),
                sides.getOrDefault(2, List.of())
        );
    }

    private Map<Integer, List<PlayerAvatarDto>> loadSidePlayersForMatch(UUID orgId, UUID matchId, String p1Fallback, String p2Fallback) {
        Map<Integer, List<PlayerAvatarDto>> result = new HashMap<>();
        result.put(1, new ArrayList<>());
        result.put(2, new ArrayList<>());
        jdbcTemplate.query("""
                SELECT mp.slot_number, mp.display_name,
                       p.id AS player_id, p.full_name AS player_name,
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
                LEFT JOIN registration_participants rp ON rp.registration_id = mp.registration_id AND rp.active_flag = TRUE
                LEFT JOIN players p ON p.id = rp.player_id
                WHERE mp.match_id = ?
                ORDER BY mp.slot_number ASC, rp.created_at ASC, rp.id ASC
                """, rs -> {
            int slot = rs.getInt("slot_number");
            if (slot != 1 && slot != 2) return;
            UUID playerId = rs.getObject("player_id", UUID.class);
            String name = rs.getString("player_name");
            if (name == null || name.isBlank()) {
                name = rs.getString("display_name");
            }
            UUID assetId = rs.getObject("effective_photo_asset_id", UUID.class);
            String photoUrl = (playerId != null && assetId != null)
                    ? "/api/v1/organizations/" + orgId + "/players/" + playerId + "/photo?v=" + assetId
                    : null;
            result.get(slot).add(new PlayerAvatarDto(playerId, name, photoUrl));
        }, matchId);
        if (result.get(1).isEmpty()) {
            result.get(1).add(new PlayerAvatarDto(null, p1Fallback, null));
        }
        if (result.get(2).isEmpty()) {
            result.get(2).add(new PlayerAvatarDto(null, p2Fallback, null));
        }
        return result;
    }

    private Map<UUID, Map<Integer, List<PlayerAvatarDto>>> loadSidePlayersForTournament(UUID orgId, UUID tournamentId) {
        Map<UUID, Map<Integer, List<PlayerAvatarDto>>> map = new HashMap<>();
        jdbcTemplate.query("""
                SELECT mp.match_id, mp.slot_number, mp.display_name,
                       p.id AS player_id, p.full_name AS player_name,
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
                WHERE m.tournament_id = ? AND m.organization_id = ?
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
            UUID assetId = rs.getObject("effective_photo_asset_id", UUID.class);
            String photoUrl = (playerId != null && assetId != null)
                    ? "/api/v1/organizations/" + orgId + "/players/" + playerId + "/photo?v=" + assetId
                    : null;
            map.computeIfAbsent(mid, k -> new HashMap<>())
                    .computeIfAbsent(slot, k -> new ArrayList<>())
                    .add(new PlayerAvatarDto(playerId, name, photoUrl));
        }, tournamentId, orgId);
        return map;
    }

    public ScoringSessionDto adjustShuttleCount(UUID orgId, UUID matchId, int delta, UUID actorUserId) {
        ScoringSessionDto dto = txTemplate.execute(status -> {
            ScoringSessionEntity s = sessionRepo.findByMatchIdAndOrganizationId(matchId, orgId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Scoring session not found."));
            int next = Math.max(0, s.getShuttlesUsed() + delta);
            s.setShuttlesUsed(next);
            s.setUpdatedAt(Instant.now());
            sessionRepo.saveAndFlush(s);
            auditService.record(orgId, actorUserId, "SHUTTLE_COUNT_UPDATED", "Match", matchId.toString(),
                    "{\"shuttlesUsed\":" + next + "}");
            return buildDto(orgId, s);
        });
        emitOutboxAndBroadcast(dto);
        return dto;
    }

    private String formatScoreSummary(List<MatchGameEntity> games) {
        List<String> parts = new ArrayList<>();
        for (MatchGameEntity g : games) {
            parts.add(g.getSide1Points() + "-" + g.getSide2Points());
        }
        return String.join(", ", parts);
    }

    @Transactional(readOnly = true)
    public byte[] generateScoreSheetPdf(UUID orgId, UUID matchId, String requestedMode) {
        Map<String, Object> row;
        try {
            row = jdbcTemplate.queryForMap("""
                    SELECT m.id, m.match_code, m.round_name, m.status AS match_status, m.score_summary, m.winner_registration_id,
                           mo.live_started_at AS started_at, m.completed_at,
                           t.name AS tournament_name, t.venue_name, t.city, t.start_date, t.end_date,
                           o.name AS org_name, o.logo_asset_id AS org_logo_asset_id,
                           c.name AS category_name, c.discipline, c.match_format,
                           ct.name AS court_name,
                           TO_CHAR(ms.scheduled_start AT TIME ZONE 'UTC', 'DD Mon HH24:MI') AS scheduled_time,
                           COALESCE(ss.best_of_games, crs.best_of_games, 3) AS best_of_games,
                           COALESCE(ss.points_to_win, crs.points_to_win, 21) AS points_to_win,
                           COALESCE(ss.interval_at_points, CASE WHEN COALESCE(crs.points_to_win, 21) = 15 THEN 8 ELSE 11 END) AS interval_points,
                           ss.shuttles_used, ss.status AS session_status,
                           COALESCE(ua.umpire_name, u.full_name) AS umpire_name
                    FROM matches m
                    JOIN tournaments t ON t.id = m.tournament_id
                    JOIN organizations o ON o.id = t.organization_id
                    JOIN tournament_categories c ON c.id = m.category_id
                    LEFT JOIN category_rule_sets crs ON crs.category_id = c.id
                    LEFT JOIN match_operations mo ON mo.match_id = m.id
                    LEFT JOIN match_schedules ms ON ms.match_id = m.id AND ms.status <> 'CANCELLED'
                    LEFT JOIN courts ct ON ct.id = COALESCE(mo.court_id, ms.court_id)
                    LEFT JOIN umpire_assignments ua ON ua.match_id = m.id
                    LEFT JOIN scoring_sessions ss ON ss.match_id = m.id
                    LEFT JOIN users u ON u.id = ss.scorer_user_id
                    WHERE m.id = ? AND m.organization_id = ?
                    """, matchId, orgId);
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found.");
        }

        List<Map<String, Object>> sideRows = jdbcTemplate.queryForList("""
                SELECT mp.slot_number, mp.registration_id, mp.display_name, mp.seed_number
                FROM match_participants mp
                WHERE mp.match_id = ?
                ORDER BY mp.slot_number ASC
                """, matchId);

        String side1Name = sideRows.size() >= 1 ? String.valueOf(sideRows.get(0).get("display_name")) : "Side A";
        Integer side1Seed = sideRows.size() >= 1 && sideRows.get(0).get("seed_number") != null
                ? ((Number) sideRows.get(0).get("seed_number")).intValue() : null;
        UUID reg1Id = sideRows.size() >= 1 ? (UUID) sideRows.get(0).get("registration_id") : null;

        String side2Name = sideRows.size() >= 2 ? String.valueOf(sideRows.get(1).get("display_name")) : "Side B";
        Integer side2Seed = sideRows.size() >= 2 && sideRows.get(1).get("seed_number") != null
                ? ((Number) sideRows.get(1).get("seed_number")).intValue() : null;
        UUID reg2Id = sideRows.size() >= 2 ? (UUID) sideRows.get(1).get("registration_id") : null;

        UUID winnerRegId = (UUID) row.get("winner_registration_id");
        Integer winnerSlot = winnerRegId == null ? null
                : (winnerRegId.equals(reg1Id) ? 1 : (winnerRegId.equals(reg2Id) ? 2 : null));
        String winnerName = Integer.valueOf(1).equals(winnerSlot) ? side1Name
                : (Integer.valueOf(2).equals(winnerSlot) ? side2Name : null);

        List<ScoreSheetPdfGenerator.GameLineSpec> games = gameRepo.findByMatchIdOrderByGameNumberAsc(matchId).stream()
                .map(g -> new ScoreSheetPdfGenerator.GameLineSpec(g.getGameNumber(), g.getSide1Points(), g.getSide2Points(), g.getWinnerSlot()))
                .toList();

        boolean hasRecordedPoints = games.stream().anyMatch(g -> g.side1Points() > 0 || g.side2Points() > 0);
        String mode = requestedMode == null ? "AUTO" : requestedMode.trim().toUpperCase(java.util.Locale.ROOT);
        boolean blankMode = "BLANK".equals(mode) || ("AUTO".equals(mode) && !hasRecordedPoints && !"COMPLETED".equals(String.valueOf(row.get("match_status"))));

        byte[] orgLogoBytes = loadAssetSafe(orgId, (UUID) row.get("org_logo_asset_id"));
        byte[] side1Photo = loadPrimaryNonMinorPhoto(orgId, matchId, 1);
        byte[] side2Photo = loadPrimaryNonMinorPhoto(orgId, matchId, 2);

        String durationText = null;
        if (row.get("started_at") instanceof java.sql.Timestamp tsStart && row.get("completed_at") instanceof java.sql.Timestamp tsEnd) {
            long mins = Math.max(1, java.time.Duration.between(tsStart.toInstant(), tsEnd.toInstant()).toMinutes());
            durationText = mins + " min";
        }

        String venue = row.get("venue_name") != null ? String.valueOf(row.get("venue_name")) : "";
        String city = row.get("city") != null ? String.valueOf(row.get("city")) : "";
        String venueFull = venue.isBlank() ? city : (city.isBlank() ? venue : venue + ", " + city);
        Object sd = row.get("start_date");
        Object ed = row.get("end_date");
        String dates = sd != null ? (ed != null ? sd + " - " + ed : String.valueOf(sd)) : "Match Day";

        String discipline = String.valueOf(row.get("discipline")).trim().toUpperCase(java.util.Locale.ROOT);
        String matchFormat = String.valueOf(row.get("match_format"));
        String fmtLabel = ("XD".equals(discipline) || "WRXD".equals(discipline) || "WR_XD".equals(discipline))
                ? "MIXED_DOUBLES"
                : matchFormat;

        return ScoreSheetPdfGenerator.generatePdf(new ScoreSheetPdfGenerator.ScoreSheetSpec(
                blankMode,
                String.valueOf(row.get("org_name")),
                orgLogoBytes,
                String.valueOf(row.get("tournament_name")),
                venueFull,
                dates,
                String.valueOf(row.get("category_name")),
                fmtLabel,
                String.valueOf(row.get("match_code")),
                String.valueOf(row.get("round_name")),
                row.get("court_name") != null ? String.valueOf(row.get("court_name")) : null,
                row.get("scheduled_time") != null ? String.valueOf(row.get("scheduled_time")) : null,
                row.get("session_status") != null ? String.valueOf(row.get("session_status")) : String.valueOf(row.get("match_status")),
                row.get("umpire_name") != null ? String.valueOf(row.get("umpire_name")) : null,
                side1Name, side1Seed, side1Photo,
                side2Name, side2Seed, side2Photo,
                ((Number) row.get("best_of_games")).intValue(),
                ((Number) row.get("points_to_win")).intValue(),
                ((Number) row.get("interval_points")).intValue(),
                row.get("shuttles_used") != null ? ((Number) row.get("shuttles_used")).intValue() : 0,
                durationText,
                winnerSlot,
                winnerName,
                row.get("score_summary") != null ? String.valueOf(row.get("score_summary")) : formatSummaryFromSpecs(games),
                games
        ));
    }

    private String formatSummaryFromSpecs(List<ScoreSheetPdfGenerator.GameLineSpec> games) {
        List<String> parts = new ArrayList<>();
        for (var g : games) {
            parts.add(g.side1Points() + "-" + g.side2Points());
        }
        return String.join(", ", parts);
    }

    private byte[] loadPrimaryNonMinorPhoto(UUID orgId, UUID matchId, int slotNumber) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT p.is_minor,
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
                       ) AS asset_id
                FROM match_participants mp
                JOIN registration_participants rp ON rp.registration_id = mp.registration_id AND rp.active_flag = TRUE
                JOIN players p ON p.id = rp.player_id
                WHERE mp.match_id = ? AND mp.slot_number = ?
                ORDER BY rp.created_at ASC
                LIMIT 1
                """, matchId, slotNumber);
        if (rows.isEmpty()) return null;
        if (Boolean.TRUE.equals(rows.get(0).get("is_minor"))) return null;
        return loadAssetSafe(orgId, (UUID) rows.get(0).get("asset_id"));
    }

    private byte[] loadAssetSafe(UUID orgId, UUID assetId) {
        if (assetId == null) return null;
        try {
            return fileAssetHelper.loadOwnedAsset(orgId, assetId).bytes();
        } catch (Exception ignored) {
            return null;
        }
    }
}
