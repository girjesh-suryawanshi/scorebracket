package com.tournamentos.results;

import com.tournamentos.audit.AuditService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class ResultsService {

    private final CategoryFinalizationRepository finalRepo;
    private final StandingRepository standingRepo;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;

    public ResultsService(
            CategoryFinalizationRepository finalRepo,
            StandingRepository standingRepo,
            AuditService auditService,
            JdbcTemplate jdbcTemplate
    ) {
        this.finalRepo = finalRepo;
        this.standingRepo = standingRepo;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
    }

    public record ResultMatchRowDto(
            UUID matchId,
            String matchCode,
            String roundName,
            String player1Name,
            String player2Name,
            String scoreSummary,
            UUID winnerRegistrationId,
            String winnerName,
            String status
    ) {}

    public record StandingDto(
            UUID registrationId,
            String participantName,
            int rankPosition,
            String awardLabel,
            int matchesPlayed,
            int matchesWon,
            int matchesLost,
            int gamesWon,
            int gamesLost,
            int gameDiff,
            int pointsFor,
            int pointsAgainst,
            int pointDiff
    ) {}

    public record CategoryResultsDto(
            UUID categoryId,
            String categoryCode,
            String categoryName,
            String discipline,
            String drawFormat,
            boolean locked,
            Instant finalizedAt,
            int totalMatches,
            int completedMatches,
            List<ResultMatchRowDto> matches,
            List<StandingDto> standings,
            List<StandingDto> plateStandings
    ) {}

    public record TournamentResultsDto(
            UUID tournamentId,
            String tournamentName,
            int totalCategories,
            int totalMatches,
            int completedMatches,
            List<CategoryResultsDto> categories
    ) {}

    @Transactional(readOnly = true)
    public TournamentResultsDto getTournamentResults(UUID orgId, UUID tournamentId) {
        List<String> tNames = jdbcTemplate.queryForList(
                "SELECT name FROM tournaments WHERE id = ? AND organization_id = ?", String.class, tournamentId, orgId);
        if (tNames.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found.");

        List<Map<String, Object>> cats = jdbcTemplate.queryForList("""
                SELECT c.id, c.code, c.name, c.discipline, COALESCE(d.format, c.draw_format) AS fmt
                FROM tournament_categories c
                LEFT JOIN draws d ON d.category_id = c.id
                WHERE c.tournament_id = ?
                ORDER BY c.sort_order ASC, c.name ASC
                """, tournamentId);

        Map<UUID, CategoryFinalizationEntity> finals = new HashMap<>();
        finalRepo.findByTournamentIdAndOrganizationId(tournamentId, orgId)
                .forEach(f -> finals.put(f.getCategoryId(), f));

        List<CategoryResultsDto> catDtos = new ArrayList<>();
        int grandTotal = 0, grandCompleted = 0;

        for (Map<String, Object> c : cats) {
            UUID cid = (UUID) c.get("id");
            String fmt = (String) c.get("fmt");
            CategoryFinalizationEntity fin = finals.get(cid);
            boolean locked = fin != null && fin.isLocked();

            List<ResultMatchRowDto> matchRows = loadMatchRows(orgId, cid);
            int total = matchRows.size();
            int completed = (int) matchRows.stream().filter(m -> "COMPLETED".equals(m.status())).count();
            grandTotal += total;
            grandCompleted += completed;

            List<StandingDto> standingDtos = standingRepo.findByCategoryIdAndOrganizationIdOrderByRankPositionAsc(cid, orgId)
                    .stream().map(this::toStandingDto).toList();
            if (standingDtos.isEmpty()) {
                standingDtos = computeLiveStandings(orgId, cid, fmt).stream()
                        .map(r -> new StandingDto(r.registrationId(), r.participantName(), r.rankPosition(), r.awardLabel(),
                                r.matchesPlayed(), r.matchesWon(), r.matchesLost(), r.gamesWon(), r.gamesLost(),
                                r.gamesWon() - r.gamesLost(), r.pointsFor(), r.pointsAgainst(), r.pointsFor() - r.pointsAgainst()))
                        .toList();
            }

            catDtos.add(new CategoryResultsDto(
                    cid, (String) c.get("code"), (String) c.get("name"), (String) c.get("discipline"),
                    fmt, locked, fin != null ? fin.getFinalizedAt() : null, total, completed, matchRows, standingDtos,
                    computePlateStandings(orgId, cid)
            ));
        }

        return new TournamentResultsDto(tournamentId, tNames.get(0), cats.size(), grandTotal, grandCompleted, catDtos);
    }

    @Transactional
    public TournamentResultsDto recomputeStandings(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId) {
        assertUnlocked(orgId, categoryId);
        persistComputedStandings(orgId, tournamentId, categoryId);
        auditService.record(orgId, actorUserId, "STANDINGS_RECOMPUTED", "Category", categoryId.toString(), "{}");
        return getTournamentResults(orgId, tournamentId);
    }

    @Transactional
    public TournamentResultsDto finalizeCategory(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId) {
        assertUnlocked(orgId, categoryId);
        persistComputedStandings(orgId, tournamentId, categoryId);

        CategoryFinalizationEntity fin = finalRepo.findByCategoryIdAndOrganizationId(categoryId, orgId)
                .orElseGet(CategoryFinalizationEntity::new);
        fin.setOrganizationId(orgId);
        fin.setTournamentId(tournamentId);
        fin.setCategoryId(categoryId);
        fin.setLocked(true);
        fin.setFinalizedByUserId(actorUserId);
        fin.setFinalizedAt(Instant.now());
        fin.setUnfinalizedReason(null);
        finalRepo.saveAndFlush(fin);

        auditService.record(orgId, actorUserId, "CATEGORY_RESULTS_FINALIZED", "Category", categoryId.toString(), "{}");
        return getTournamentResults(orgId, tournamentId);
    }

    @Transactional
    public TournamentResultsDto unfinalizeCategory(UUID orgId, UUID tournamentId, UUID categoryId, String reason, UUID actorUserId) {
        if (reason == null || reason.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Audit reason is required to unfinalize results.");
        }
        CategoryFinalizationEntity fin = finalRepo.findByCategoryIdAndOrganizationId(categoryId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category finalization not found."));
        fin.setLocked(false);
        fin.setUnfinalizedReason(reason.trim());
        finalRepo.saveAndFlush(fin);

        auditService.record(orgId, actorUserId, "CATEGORY_RESULTS_UNFINALIZED", "Category", categoryId.toString(),
                "{\"reason\":\"" + reason.trim().replace("\"", "'") + "\"}");
        return getTournamentResults(orgId, tournamentId);
    }

    @Transactional
    public Map<String, Object> applyEloForCategory(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId) {
        List<Map<String, Object>> completed = jdbcTemplate.queryForList("""
                SELECT m.id AS match_id, m.winner_registration_id
                FROM matches m
                WHERE m.tournament_id = ? AND m.category_id = ? AND m.organization_id = ?
                  AND m.is_bye = FALSE AND m.status = 'COMPLETED' AND m.winner_registration_id IS NOT NULL
                ORDER BY m.round_number ASC, m.match_order ASC
                """, tournamentId, categoryId, orgId);

        int appliedMatches = 0;
        for (Map<String, Object> m : completed) {
            UUID matchId = (UUID) m.get("match_id");
            UUID winnerRegId = (UUID) m.get("winner_registration_id");
            List<Map<String, Object>> parts = jdbcTemplate.queryForList("""
                    SELECT mp.registration_id, rp.player_id, p.elo_rating
                    FROM match_participants mp
                    JOIN registration_participants rp ON rp.registration_id = mp.registration_id AND rp.active_flag = TRUE
                    JOIN players p ON p.id = rp.player_id
                    WHERE mp.match_id = ? AND mp.registration_id IS NOT NULL
                    ORDER BY mp.slot_number ASC
                    """, matchId);

            List<Map<String, Object>> winPlayers = parts.stream().filter(p -> winnerRegId.equals(p.get("registration_id"))).toList();
            List<Map<String, Object>> losePlayers = parts.stream().filter(p -> !winnerRegId.equals(p.get("registration_id"))).toList();
            if (winPlayers.isEmpty() || losePlayers.isEmpty()) continue;

            double avgWin = winPlayers.stream().mapToInt(p -> ((Number) p.get("elo_rating")).intValue()).average().orElse(1200);
            double avgLose = losePlayers.stream().mapToInt(p -> ((Number) p.get("elo_rating")).intValue()).average().orElse(1200);
            double expWin = 1.0 / (1.0 + Math.pow(10.0, (avgLose - avgWin) / 400.0));
            int delta = Math.max(1, (int) Math.round(32.0 * (1.0 - expWin)));

            boolean anyInserted = false;
            for (Map<String, Object> wp : winPlayers) {
                UUID pid = (UUID) wp.get("player_id");
                int oldElo = ((Number) wp.get("elo_rating")).intValue();
                int inserted = jdbcTemplate.update("""
                        INSERT INTO player_rating_history (id, organization_id, tournament_id, category_id, player_id, match_id, old_elo, new_elo, delta, created_at)
                        VALUES (gen_random_uuid(), ?, ?, ?, ?, ?, ?, ?, ?, NOW())
                        ON CONFLICT (player_id, match_id) DO NOTHING
                        """, orgId, tournamentId, categoryId, pid, matchId, oldElo, oldElo + delta, delta);
                if (inserted > 0) {
                    anyInserted = true;
                    jdbcTemplate.update(
                            "UPDATE players SET elo_rating = elo_rating + ?, matches_played = matches_played + 1, matches_won = matches_won + 1 WHERE id = ?",
                            delta, pid);
                }
            }
            for (Map<String, Object> lp : losePlayers) {
                UUID pid = (UUID) lp.get("player_id");
                int oldElo = ((Number) lp.get("elo_rating")).intValue();
                int inserted = jdbcTemplate.update("""
                        INSERT INTO player_rating_history (id, organization_id, tournament_id, category_id, player_id, match_id, old_elo, new_elo, delta, created_at)
                        VALUES (gen_random_uuid(), ?, ?, ?, ?, ?, ?, ?, ?, NOW())
                        ON CONFLICT (player_id, match_id) DO NOTHING
                        """, orgId, tournamentId, categoryId, pid, matchId, oldElo, Math.max(100, oldElo - delta), -delta);
                if (inserted > 0) {
                    anyInserted = true;
                    jdbcTemplate.update(
                            "UPDATE players SET elo_rating = GREATEST(100, elo_rating - ?), matches_played = matches_played + 1 WHERE id = ?",
                            delta, pid);
                }
            }
            if (anyInserted) appliedMatches++;
        }
        auditService.record(orgId, actorUserId, "ELO_RATINGS_SYNCED", "Category", categoryId.toString(),
                "{\"appliedMatches\":" + appliedMatches + "}");
        return Map.of("categoryId", categoryId.toString(), "appliedMatches", appliedMatches);
    }

    @Transactional(readOnly = true)
    public boolean isCategoryLocked(UUID orgId, UUID categoryId) {
        return finalRepo.findByCategoryIdAndOrganizationId(categoryId, orgId)
                .map(CategoryFinalizationEntity::isLocked)
                .orElse(false);
    }

    @Transactional(readOnly = true)
    public String exportCsv(UUID orgId, UUID tournamentId) {
        TournamentResultsDto res = getTournamentResults(orgId, tournamentId);
        StringBuilder sb = new StringBuilder("Category,Rank,Award,Participant,Played,Won,Lost,GamesDiff,PointsDiff\n");
        for (CategoryResultsDto c : res.categories()) {
            for (StandingDto s : c.standings()) {
                sb.append(csvSafe(c.categoryName())).append(',')
                        .append(s.rankPosition()).append(',')
                        .append(csvSafe(s.awardLabel())).append(',')
                        .append(csvSafe(s.participantName())).append(',')
                        .append(s.matchesPlayed()).append(',')
                        .append(s.matchesWon()).append(',')
                        .append(s.matchesLost()).append(',')
                        .append(s.gameDiff()).append(',')
                        .append(s.pointDiff()).append('\n');
            }
        }
        return sb.toString();
    }

    private void assertUnlocked(UUID orgId, UUID categoryId) {
        if (isCategoryLocked(orgId, categoryId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Category results are finalized and locked. Audit-unfinalize before modifying standings.");
        }
    }

    private void persistComputedStandings(UUID orgId, UUID tournamentId, UUID categoryId) {
        String fmt = jdbcTemplate.queryForObject(
                "SELECT COALESCE((SELECT format FROM draws WHERE category_id = ?), (SELECT draw_format FROM tournament_categories WHERE id = ?))",
                String.class, categoryId, categoryId);
        List<StandingsCalculator.RankedStanding> ranked = computeLiveStandings(orgId, categoryId, fmt);

        standingRepo.deleteByCategoryIdAndOrganizationId(categoryId, orgId);
        standingRepo.flush();

        Instant now = Instant.now();
        for (var r : ranked) {
            StandingEntity e = new StandingEntity();
            e.setOrganizationId(orgId);
            e.setTournamentId(tournamentId);
            e.setCategoryId(categoryId);
            e.setRegistrationId(r.registrationId());
            e.setParticipantName(r.participantName());
            e.setRankPosition(r.rankPosition());
            e.setAwardLabel(r.awardLabel());
            e.setMatchesPlayed(r.matchesPlayed());
            e.setMatchesWon(r.matchesWon());
            e.setMatchesLost(r.matchesLost());
            e.setGamesWon(r.gamesWon());
            e.setGamesLost(r.gamesLost());
            e.setPointsFor(r.pointsFor());
            e.setPointsAgainst(r.pointsAgainst());
            e.setUpdatedAt(now);
            standingRepo.saveAndFlush(e);
        }
    }

    private List<StandingsCalculator.RankedStanding> computeLiveStandings(UUID orgId, UUID categoryId, String drawFormat) {
        Map<UUID, String> entrants = new LinkedHashMap<>();
        jdbcTemplate.query("""
                SELECT r.id, COALESCE(tm.display_name, STRING_AGG(p.full_name, ' / ' ORDER BY p.full_name)) AS label
                FROM registrations r
                JOIN registration_participants rp ON rp.registration_id = r.id AND rp.active_flag = TRUE
                JOIN players p ON p.id = rp.player_id
                LEFT JOIN teams tm ON tm.id = r.team_id
                WHERE r.category_id = ? AND r.organization_id = ? AND r.status = 'APPROVED'
                GROUP BY r.id, tm.display_name
                """, rs -> {
            entrants.put(rs.getObject("id", UUID.class), rs.getString("label"));
        }, categoryId, orgId);

        List<Map<String, Object>> mRows = jdbcTemplate.queryForList("""
                SELECT m.id, m.round_number, m.winner_registration_id, m.is_bye
                FROM matches m
                WHERE m.category_id = ? AND m.organization_id = ? AND COALESCE(m.bracket_stage, 'MAIN') = 'MAIN'
                """, categoryId, orgId);
        int maxRound = mRows.stream().mapToInt(r -> ((Number) r.get("round_number")).intValue()).max().orElse(1);

        Map<UUID, List<Map<String, Object>>> partsByMatch = new HashMap<>();
        jdbcTemplate.query("""
                SELECT mp.match_id, mp.slot_number, mp.registration_id, mp.display_name
                FROM match_participants mp
                JOIN matches m ON m.id = mp.match_id
                WHERE m.category_id = ? AND m.organization_id = ?
                ORDER BY mp.slot_number ASC
                """, rs -> {
            UUID mid = rs.getObject("match_id", UUID.class);
            Map<String, Object> row = new HashMap<>();
            row.put("regId", rs.getObject("registration_id", UUID.class));
            row.put("name", rs.getString("display_name"));
            partsByMatch.computeIfAbsent(mid, k -> new ArrayList<>()).add(row);
        }, categoryId, orgId);

        Map<UUID, int[]> gameTotals = new HashMap<>();
        jdbcTemplate.query("""
                SELECT mg.match_id, mg.side1_points, mg.side2_points, mg.winner_slot
                FROM match_games mg
                JOIN matches m ON m.id = mg.match_id
                WHERE m.category_id = ? AND m.organization_id = ?
                """, rs -> {
            UUID mid = rs.getObject("match_id", UUID.class);
            int[] arr = gameTotals.computeIfAbsent(mid, k -> new int[4]); // g1, g2, p1, p2
            int p1 = rs.getInt("side1_points");
            int p2 = rs.getInt("side2_points");
            Integer w = rs.getObject("winner_slot", Integer.class);
            if (Integer.valueOf(1).equals(w)) arr[0]++;
            else if (Integer.valueOf(2).equals(w)) arr[1]++;
            arr[2] += p1;
            arr[3] += p2;
        }, categoryId, orgId);

        List<StandingsCalculator.MatchStatInput> inputs = new ArrayList<>();
        for (Map<String, Object> m : mRows) {
            UUID mid = (UUID) m.get("id");
            var parts = partsByMatch.getOrDefault(mid, List.of());
            UUID r1 = parts.size() >= 1 ? (UUID) parts.get(0).get("regId") : null;
            String n1 = parts.size() >= 1 ? (String) parts.get(0).get("name") : "TBD";
            UUID r2 = parts.size() >= 2 ? (UUID) parts.get(1).get("regId") : null;
            String n2 = parts.size() >= 2 ? (String) parts.get(1).get("name") : "TBD";
            UUID winId = (UUID) m.get("winner_registration_id");
            int[] gt = gameTotals.getOrDefault(mid, new int[]{
                    winId != null && winId.equals(r1) ? 2 : 0,
                    winId != null && winId.equals(r2) ? 2 : 0,
                    0, 0
            });
            inputs.add(new StandingsCalculator.MatchStatInput(
                    r1, n1, r2, n2, winId, gt[0], gt[1], gt[2], gt[3],
                    ((Number) m.get("round_number")).intValue(), maxRound, Boolean.TRUE.equals(m.get("is_bye"))
            ));
        }

        return StandingsCalculator.compute(drawFormat, inputs, entrants);
    }

    private List<StandingDto> computePlateStandings(UUID orgId, UUID categoryId) {
        List<Map<String, Object>> plateRows = jdbcTemplate.queryForList("""
                SELECT m.id, m.round_number, m.winner_registration_id, m.is_bye
                FROM matches m
                WHERE m.category_id = ? AND m.organization_id = ? AND m.bracket_stage = 'PLATE'
                """, categoryId, orgId);
        if (plateRows.isEmpty()) {
            return List.of();
        }
        int maxRound = plateRows.stream().mapToInt(r -> ((Number) r.get("round_number")).intValue()).max().orElse(1);
        Map<UUID, String> plateEntrants = new LinkedHashMap<>();
        jdbcTemplate.query("""
                SELECT DISTINCT mp.registration_id, mp.display_name
                FROM match_participants mp
                JOIN matches m ON m.id = mp.match_id
                WHERE m.category_id = ? AND m.organization_id = ? AND m.bracket_stage = 'PLATE' AND mp.registration_id IS NOT NULL
                """, rs -> {
                    plateEntrants.put(rs.getObject("registration_id", UUID.class), rs.getString("display_name"));
                }, categoryId, orgId);

        Map<UUID, List<Map<String, Object>>> partsByMatch = new HashMap<>();
        jdbcTemplate.query("""
                SELECT mp.match_id, mp.slot_number, mp.registration_id, mp.display_name
                FROM match_participants mp
                JOIN matches m ON m.id = mp.match_id
                WHERE m.category_id = ? AND m.organization_id = ? AND m.bracket_stage = 'PLATE'
                ORDER BY mp.slot_number ASC
                """, rs -> {
            UUID mid = rs.getObject("match_id", UUID.class);
            Map<String, Object> row = new HashMap<>();
            row.put("regId", rs.getObject("registration_id", UUID.class));
            row.put("name", rs.getString("display_name"));
            partsByMatch.computeIfAbsent(mid, k -> new ArrayList<>()).add(row);
        }, categoryId, orgId);

        List<StandingsCalculator.MatchStatInput> inputs = new ArrayList<>();
        for (Map<String, Object> m : plateRows) {
            UUID mid = (UUID) m.get("id");
            var parts = partsByMatch.getOrDefault(mid, List.of());
            UUID r1 = parts.size() >= 1 ? (UUID) parts.get(0).get("regId") : null;
            String n1 = parts.size() >= 1 ? (String) parts.get(0).get("name") : "TBD";
            UUID r2 = parts.size() >= 2 ? (UUID) parts.get(1).get("regId") : null;
            String n2 = parts.size() >= 2 ? (String) parts.get(1).get("name") : "TBD";
            UUID winId = (UUID) m.get("winner_registration_id");
            inputs.add(new StandingsCalculator.MatchStatInput(
                    r1, n1, r2, n2, winId,
                    winId != null && winId.equals(r1) ? 2 : 0,
                    winId != null && winId.equals(r2) ? 2 : 0,
                    0, 0,
                    ((Number) m.get("round_number")).intValue(), maxRound, Boolean.TRUE.equals(m.get("is_bye"))
            ));
        }

        return StandingsCalculator.compute("KNOCKOUT", inputs, plateEntrants).stream()
                .map(r -> new StandingDto(
                        r.registrationId(), r.participantName(), r.rankPosition(),
                        "Plate " + r.awardLabel(), r.matchesPlayed(), r.matchesWon(), r.matchesLost(),
                        r.gamesWon(), r.gamesLost(), r.gamesWon() - r.gamesLost(),
                        r.pointsFor(), r.pointsAgainst(), r.pointsFor() - r.pointsAgainst()
                ))
                .toList();
    }

    private List<ResultMatchRowDto> loadMatchRows(UUID orgId, UUID categoryId) {
        List<Map<String, Object>> mRows = jdbcTemplate.queryForList("""
                SELECT id, match_code, round_name, score_summary, winner_registration_id, status
                FROM matches
                WHERE category_id = ? AND organization_id = ? AND is_bye = FALSE
                ORDER BY round_number ASC, match_order ASC
                """, categoryId, orgId);
        Map<UUID, List<Map<String, Object>>> parts = new HashMap<>();
        jdbcTemplate.query("""
                SELECT mp.match_id, mp.registration_id, mp.display_name
                FROM match_participants mp
                JOIN matches m ON m.id = mp.match_id
                WHERE m.category_id = ? AND m.organization_id = ?
                ORDER BY mp.slot_number ASC
                """, rs -> {
            UUID mid = rs.getObject("match_id", UUID.class);
            Map<String, Object> r = new HashMap<>();
            r.put("regId", rs.getObject("registration_id", UUID.class));
            r.put("name", rs.getString("display_name"));
            parts.computeIfAbsent(mid, k -> new ArrayList<>()).add(r);
        }, categoryId, orgId);

        List<ResultMatchRowDto> list = new ArrayList<>();
        for (Map<String, Object> m : mRows) {
            UUID mid = (UUID) m.get("id");
            var ps = parts.getOrDefault(mid, List.of());
            String p1 = ps.size() >= 1 ? (String) ps.get(0).get("name") : "TBD";
            String p2 = ps.size() >= 2 ? (String) ps.get(1).get("name") : "TBD";
            UUID winId = (UUID) m.get("winner_registration_id");
            String winName = null;
            if (winId != null) {
                for (var p : ps) {
                    if (winId.equals(p.get("regId"))) winName = (String) p.get("name");
                }
            }
            list.add(new ResultMatchRowDto(
                    mid, (String) m.get("match_code"), (String) m.get("round_name"),
                    p1, p2, (String) m.get("score_summary"), winId, winName, (String) m.get("status")
            ));
        }
        return list;
    }

    private StandingDto toStandingDto(StandingEntity e) {
        return new StandingDto(
                e.getRegistrationId(), e.getParticipantName(), e.getRankPosition(), e.getAwardLabel(),
                e.getMatchesPlayed(), e.getMatchesWon(), e.getMatchesLost(), e.getGamesWon(), e.getGamesLost(),
                e.getGamesWon() - e.getGamesLost(), e.getPointsFor(), e.getPointsAgainst(), e.getPointsFor() - e.getPointsAgainst()
        );
    }

    private static String csvSafe(String v) {
        if (v == null) return "";
        String cleaned = v.replace("\"", "\"\"");
        if (!cleaned.isEmpty() && "=+-@\t\r".indexOf(cleaned.charAt(0)) >= 0) {
            cleaned = "'" + cleaned;
        }
        return "\"" + cleaned + "\"";
    }
}
