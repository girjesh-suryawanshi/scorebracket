package com.tournamentos.teamties;

import com.tournamentos.audit.AuditService;
import com.tournamentos.registrations.RegistrationService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class TeamTieService {

    private final JdbcTemplate jdbcTemplate;
    private final RegistrationService registrationService;
    private final AuditService auditService;

    public TeamTieService(
            JdbcTemplate jdbcTemplate,
            RegistrationService registrationService,
            AuditService auditService
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.registrationService = registrationService;
        this.auditService = auditService;
    }

    public record TieConfigDto(
            UUID categoryId,
            String tieFormat,
            int bestOfRubbers,
            List<String> rubberTemplates
    ) {}

    public record ConfigureTieRequest(
            String tieFormat,
            Integer bestOfRubbers,
            List<String> rubberTemplates
    ) {}

    public record TieRubberDto(
            UUID id,
            int rubberOrder,
            String rubberCode,
            String rubberType,
            String team1Lineup,
            String team2Lineup,
            String scoreSummary,
            Integer winnerSide,
            String status
    ) {}

    public record TeamTieDto(
            UUID id,
            UUID categoryId,
            String tieCode,
            int roundNumber,
            String roundName,
            int tieOrder,
            UUID team1RegistrationId,
            UUID team2RegistrationId,
            String team1Name,
            String team2Name,
            int team1Score,
            int team2Score,
            UUID winnerRegistrationId,
            UUID courtId,
            String status,
            List<TieRubberDto> rubbers
    ) {}

    public record UpdateLineupItem(UUID rubberId, String team1Lineup, String team2Lineup) {}
    public record ScoreRubberRequest(int winnerSide, String scoreSummary) {}

    @Transactional
    public TieConfigDto configureCategoryTie(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId, ConfigureTieRequest req) {
        assertCategoryOwned(orgId, tournamentId, categoryId);
        String fmt = req != null && req.tieFormat() != null && !req.tieFormat().isBlank()
                ? req.tieFormat().trim().toUpperCase(Locale.ROOT)
                : "3S_2D";
        List<String> templates = (req != null && req.rubberTemplates() != null && !req.rubberTemplates().isEmpty())
                ? req.rubberTemplates().stream().map(String::trim).filter(s -> !s.isEmpty()).toList()
                : defaultTemplates(fmt);
        int bestOf = (req != null && req.bestOfRubbers() != null && req.bestOfRubbers() >= 1)
                ? req.bestOfRubbers()
                : templates.size();
        String joined = String.join(",", templates);

        jdbcTemplate.update(
                """
                INSERT INTO team_tie_configs (id, organization_id, category_id, tie_format, best_of_rubbers, rubbers_json, created_at)
                VALUES (gen_random_uuid(), ?, ?, ?, ?, ?, NOW())
                ON CONFLICT (category_id) DO UPDATE
                SET tie_format = EXCLUDED.tie_format, best_of_rubbers = EXCLUDED.best_of_rubbers, rubbers_json = EXCLUDED.rubbers_json
                """,
                orgId, categoryId, fmt, bestOf, joined
        );
        auditService.record(orgId, actorUserId, "TEAM_TIE_CONFIGURED", "TOURNAMENT_CATEGORY", categoryId.toString(), null);
        return getCategoryConfig(orgId, tournamentId, categoryId);
    }

    @Transactional(readOnly = true)
    public TieConfigDto getCategoryConfig(UUID orgId, UUID tournamentId, UUID categoryId) {
        assertCategoryOwned(orgId, tournamentId, categoryId);
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT tie_format, best_of_rubbers, rubbers_json FROM team_tie_configs WHERE category_id = ? AND organization_id = ?",
                categoryId, orgId
        );
        if (rows.isEmpty()) {
            return new TieConfigDto(categoryId, "3S_2D", 5, defaultTemplates("3S_2D"));
        }
        Map<String, Object> r = rows.get(0);
        String raw = String.valueOf(r.get("rubbers_json"));
        List<String> list = List.of(raw.split(","));
        return new TieConfigDto(categoryId, String.valueOf(r.get("tie_format")), ((Number) r.get("best_of_rubbers")).intValue(), list);
    }

    @Transactional
    public List<TeamTieDto> generateTies(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId) {
        assertCategoryOwned(orgId, tournamentId, categoryId);
        TieConfigDto config = getCategoryConfig(orgId, tournamentId, categoryId);

        var teams = registrationService.listForTournament(orgId, tournamentId, "APPROVED", categoryId);
        if (teams.size() < 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "At least 2 approved teams are required to generate Team Ties.");
        }

        jdbcTemplate.update("DELETE FROM team_ties WHERE category_id = ? AND organization_id = ?", categoryId, orgId);

        int tieSeq = 1;
        for (int i = 0; i + 1 < teams.size(); i += 2) {
            var t1 = teams.get(i);
            var t2 = teams.get(i + 1);
            UUID tieId = UUID.randomUUID();
            jdbcTemplate.update(
                    """
                    INSERT INTO team_ties (
                        id, organization_id, tournament_id, category_id, tie_code, round_number, round_name, tie_order,
                        team1_registration_id, team2_registration_id, team1_name, team2_name, team1_score, team2_score, status, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, 1, 'Tie Round 1', ?, ?, ?, ?, ?, 0, 0, 'READY', NOW(), NOW())
                    """,
                    tieId, orgId, tournamentId, categoryId, "TIE-" + tieSeq, tieSeq,
                    t1.id(), t2.id(), t1.displayParticipant(), t2.displayParticipant()
            );
            tieSeq++;

            List<String> templates = config.rubberTemplates();
            for (int r = 0; r < templates.size(); r++) {
                String code = templates.get(r).trim().toUpperCase(Locale.ROOT);
                String type = (code.contains("D") && !code.startsWith("WD") ? "DOUBLES" : (code.endsWith("D") || code.contains("MD") || code.contains("WD") || code.contains("XD") ? "DOUBLES" : "SINGLES"));
                jdbcTemplate.update(
                        """
                        INSERT INTO team_tie_rubbers (id, tie_id, rubber_order, rubber_code, rubber_type, status, updated_at)
                        VALUES (gen_random_uuid(), ?, ?, ?, ?, 'PENDING', NOW())
                        """,
                        tieId, r + 1, code, type
                );
            }
        }
        auditService.record(orgId, actorUserId, "TEAM_TIES_GENERATED", "TOURNAMENT_CATEGORY", categoryId.toString(), null);
        return listTies(orgId, tournamentId, categoryId);
    }

    @Transactional(readOnly = true)
    public List<TeamTieDto> listTies(UUID orgId, UUID tournamentId, UUID categoryId) {
        assertCategoryOwned(orgId, tournamentId, categoryId);
        List<Map<String, Object>> tieRows = jdbcTemplate.queryForList(
                """
                SELECT * FROM team_ties
                WHERE organization_id = ? AND tournament_id = ? AND category_id = ?
                ORDER BY round_number ASC, tie_order ASC
                """,
                orgId, tournamentId, categoryId
        );
        if (tieRows.isEmpty()) {
            return List.of();
        }
        Map<UUID, List<TieRubberDto>> rubbersByTie = new HashMap<>();
        jdbcTemplate.query(
                """
                SELECT r.* FROM team_tie_rubbers r
                JOIN team_ties t ON t.id = r.tie_id
                WHERE t.organization_id = ? AND t.category_id = ?
                ORDER BY r.rubber_order ASC
                """,
                rs -> {
                    UUID tieId = UUID.fromString(rs.getString("tie_id"));
                    Integer wSide = rs.getObject("winner_side", Integer.class);
                    rubbersByTie.computeIfAbsent(tieId, k -> new ArrayList<>()).add(new TieRubberDto(
                            UUID.fromString(rs.getString("id")),
                            rs.getInt("rubber_order"),
                            rs.getString("rubber_code"),
                            rs.getString("rubber_type"),
                            rs.getString("team1_lineup"),
                            rs.getString("team2_lineup"),
                            rs.getString("score_summary"),
                            wSide,
                            rs.getString("status")
                    ));
                },
                orgId, categoryId
        );

        List<TeamTieDto> out = new ArrayList<>();
        for (Map<String, Object> r : tieRows) {
            UUID tieId = (UUID) r.get("id");
            out.add(new TeamTieDto(
                    tieId, categoryId, String.valueOf(r.get("tie_code")),
                    ((Number) r.get("round_number")).intValue(),
                    String.valueOf(r.get("round_name")),
                    ((Number) r.get("tie_order")).intValue(),
                    (UUID) r.get("team1_registration_id"),
                    (UUID) r.get("team2_registration_id"),
                    String.valueOf(r.get("team1_name")),
                    String.valueOf(r.get("team2_name")),
                    ((Number) r.get("team1_score")).intValue(),
                    ((Number) r.get("team2_score")).intValue(),
                    (UUID) r.get("winner_registration_id"),
                    (UUID) r.get("court_id"),
                    String.valueOf(r.get("status")),
                    rubbersByTie.getOrDefault(tieId, List.of())
            ));
        }
        return out;
    }

    @Transactional
    public TeamTieDto updateLineup(UUID orgId, UUID tournamentId, UUID tieId, UUID actorUserId, List<UpdateLineupItem> items) {
        Map<String, Object> tie = findOwnedTie(orgId, tournamentId, tieId);
        if (items != null) {
            for (UpdateLineupItem item : items) {
                jdbcTemplate.update(
                        "UPDATE team_tie_rubbers SET team1_lineup = ?, team2_lineup = ?, updated_at = NOW() WHERE id = ? AND tie_id = ?",
                        trimOrNull(item.team1Lineup()), trimOrNull(item.team2Lineup()), item.rubberId(), tieId
                );
            }
        }
        auditService.record(orgId, actorUserId, "TEAM_TIE_LINEUP_UPDATED", "TEAM_TIE", tieId.toString(), null);
        UUID categoryId = (UUID) tie.get("category_id");
        return listTies(orgId, tournamentId, categoryId).stream().filter(t -> t.id().equals(tieId)).findFirst().orElseThrow();
    }

    @Transactional
    public TeamTieDto scoreRubber(UUID orgId, UUID tournamentId, UUID tieId, UUID rubberId, UUID actorUserId, ScoreRubberRequest req) {
        Map<String, Object> tie = findOwnedTie(orgId, tournamentId, tieId);
        if (req == null || (req.winnerSide() != 1 && req.winnerSide() != 2)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "winnerSide must be 1 or 2.");
        }
        int updated = jdbcTemplate.update(
                """
                UPDATE team_tie_rubbers
                SET winner_side = ?, score_summary = ?, status = 'COMPLETED', updated_at = NOW()
                WHERE id = ? AND tie_id = ?
                """,
                req.winnerSide(), trimOrNull(req.scoreSummary()), rubberId, tieId
        );
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tie rubber not found.");
        }

        UUID categoryId = (UUID) tie.get("category_id");
        TieConfigDto cfg = getCategoryConfig(orgId, tournamentId, categoryId);
        List<Integer> winners = jdbcTemplate.queryForList(
                "SELECT winner_side FROM team_tie_rubbers WHERE tie_id = ? AND status = 'COMPLETED'",
                Integer.class, tieId
        );
        int s1 = (int) winners.stream().filter(w -> w == 1).count();
        int s2 = (int) winners.stream().filter(w -> w == 2).count();
        int majority = (cfg.bestOfRubbers() / 2) + 1;

        UUID winnerRegId = null;
        String nextStatus = (s1 + s2 > 0) ? "IN_PROGRESS" : "READY";
        if (s1 >= majority) {
            winnerRegId = (UUID) tie.get("team1_registration_id");
            nextStatus = "COMPLETED";
        } else if (s2 >= majority) {
            winnerRegId = (UUID) tie.get("team2_registration_id");
            nextStatus = "COMPLETED";
        } else if (s1 + s2 >= cfg.bestOfRubbers()) {
            nextStatus = "COMPLETED";
            if (s1 > s2) winnerRegId = (UUID) tie.get("team1_registration_id");
            else if (s2 > s1) winnerRegId = (UUID) tie.get("team2_registration_id");
        }

        jdbcTemplate.update(
                "UPDATE team_ties SET team1_score = ?, team2_score = ?, winner_registration_id = ?, status = ?, updated_at = NOW() WHERE id = ?",
                s1, s2, winnerRegId, nextStatus, tieId
        );
        auditService.record(orgId, actorUserId, "TEAM_TIE_RUBBER_SCORED", "TEAM_TIE", tieId.toString(), null);
        return listTies(orgId, tournamentId, categoryId).stream().filter(t -> t.id().equals(tieId)).findFirst().orElseThrow();
    }

    private List<String> defaultTemplates(String format) {
        if ("3_SINGLES".equals(format)) return List.of("MS1", "MS2", "MS3");
        if ("SUDHIRMAN_5".equals(format)) return List.of("MS", "WS", "MD", "WD", "XD");
        return List.of("MS1", "WS1", "MD1", "WD1", "XD1");
    }

    private Map<String, Object> findOwnedTie(UUID orgId, UUID tournamentId, UUID tieId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT * FROM team_ties WHERE id = ? AND organization_id = ? AND tournament_id = ?",
                tieId, orgId, tournamentId
        );
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Team tie not found.");
        }
        return rows.get(0);
    }

    private void assertCategoryOwned(UUID orgId, UUID tournamentId, UUID categoryId) {
        Integer cnt = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*) FROM tournament_categories c
                JOIN tournaments t ON t.id = c.tournament_id
                WHERE c.id = ? AND c.tournament_id = ? AND t.organization_id = ?
                """,
                Integer.class, categoryId, tournamentId, orgId
        );
        if (cnt == null || cnt == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found in tournament.");
        }
    }

    private String trimOrNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
