package com.tournamentos.analytics;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
public class AdvancedAnalyticsService {

    private final JdbcTemplate jdbcTemplate;

    public AdvancedAnalyticsService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public record CategoryBreakdownDto(String code, String name, long registrations, int maxEntries, long matches, long completedMatches) {}
    public record RoundBreakdownDto(String roundName, long matchCount) {}
    public record StatusBreakdownDto(String status, long count) {}
    public record TopPlayerStatDto(String participantName, int matchesPlayed, int matchesWon, double winRatePct) {}

    public record AnalyticsDashboardDto(
            UUID organizationId,
            UUID tournamentId,
            String scopeTitle,
            long totalTournaments,
            long totalRegistrations,
            long totalMatches,
            long completedMatches,
            double completionRatePct,
            long certificatesIssued,
            long collectionMinor,
            List<CategoryBreakdownDto> categoryBreakdown,
            List<RoundBreakdownDto> roundBreakdown,
            List<StatusBreakdownDto> matchStatusBreakdown,
            List<TopPlayerStatDto> topPlayers
    ) {}

    @Transactional(readOnly = true)
    public AnalyticsDashboardDto getAnalytics(UUID orgId, UUID tournamentId) {
        String scopeTitle = "Organization Overview";
        if (tournamentId != null) {
            List<String> names = jdbcTemplate.queryForList(
                    "SELECT name FROM tournaments WHERE id = ? AND organization_id = ?", String.class, tournamentId, orgId);
            if (names.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found.");
            scopeTitle = names.get(0);
        }

        String tFilter = tournamentId != null ? " AND tournament_id = ? " : "";
        Object[] args = tournamentId != null ? new Object[]{orgId, tournamentId} : new Object[]{orgId};

        long totalTournaments = scalar("SELECT COUNT(*) FROM tournaments WHERE organization_id = ?" + (tournamentId != null ? " AND id = ?" : ""), args);
        long totalRegs = scalar("SELECT COUNT(*) FROM registrations WHERE organization_id = ? AND status IN ('APPROVED', 'RESERVED')" + tFilter, args);
        long totalMatches = scalar("SELECT COUNT(*) FROM matches WHERE organization_id = ? AND is_bye = FALSE" + tFilter, args);
        long completedMatches = scalar("SELECT COUNT(*) FROM matches WHERE organization_id = ? AND is_bye = FALSE AND status = 'COMPLETED'" + tFilter, args);
        double completionPct = totalMatches == 0 ? 0.0 : Math.round((completedMatches * 1000.0) / totalMatches) / 10.0;
        long certsIssued = scalar("SELECT COUNT(*) FROM certificates WHERE organization_id = ? AND status = 'ISSUED'" + tFilter, args);
        long collectionMinor = scalar("""
                SELECT COALESCE(SUM(amount_minor), 0)
                FROM payment_orders
                WHERE organization_id = ? AND domain = 'ENTRY_FEE' AND status = 'PAID'
                """ + tFilter, args);

        List<CategoryBreakdownDto> catRows = jdbcTemplate.query("""
                SELECT c.code, c.name, c.max_entries,
                       (SELECT COUNT(*) FROM registrations r WHERE r.category_id = c.id AND r.status IN ('APPROVED', 'RESERVED')) AS reg_cnt,
                       (SELECT COUNT(*) FROM matches m WHERE m.category_id = c.id AND m.is_bye = FALSE) AS match_cnt,
                       (SELECT COUNT(*) FROM matches m WHERE m.category_id = c.id AND m.is_bye = FALSE AND m.status = 'COMPLETED') AS comp_cnt
                FROM tournament_categories c
                JOIN tournaments t ON t.id = c.tournament_id
                WHERE t.organization_id = ?
                """ + (tournamentId != null ? " AND t.id = ? " : "") + """
                ORDER BY reg_cnt DESC, c.sort_order ASC
                """, (rs, idx) -> new CategoryBreakdownDto(
                rs.getString("code"), rs.getString("name"), rs.getLong("reg_cnt"),
                rs.getInt("max_entries"), rs.getLong("match_cnt"), rs.getLong("comp_cnt")
        ), args);

        List<RoundBreakdownDto> roundRows = jdbcTemplate.query("""
                SELECT round_name, COUNT(*) AS cnt
                FROM matches
                WHERE organization_id = ? AND is_bye = FALSE
                """ + tFilter + """
                GROUP BY round_number, round_name
                ORDER BY round_number ASC
                """, (rs, idx) -> new RoundBreakdownDto(rs.getString("round_name"), rs.getLong("cnt")), args);

        List<StatusBreakdownDto> statusRows = jdbcTemplate.query("""
                SELECT status, COUNT(*) AS cnt
                FROM matches
                WHERE organization_id = ? AND is_bye = FALSE
                """ + tFilter + """
                GROUP BY status
                ORDER BY cnt DESC
                """, (rs, idx) -> new StatusBreakdownDto(rs.getString("status"), rs.getLong("cnt")), args);

        List<TopPlayerStatDto> topPlayers = jdbcTemplate.query("""
                SELECT participant_name, SUM(matches_played) AS played, SUM(matches_won) AS won
                FROM standings
                WHERE organization_id = ?
                """ + tFilter + """
                GROUP BY participant_name
                HAVING SUM(matches_played) > 0
                ORDER BY won DESC, played ASC
                LIMIT 10
                """, (rs, idx) -> {
            int p = rs.getInt("played");
            int w = rs.getInt("won");
            double pct = p == 0 ? 0.0 : Math.round((w * 1000.0) / p) / 10.0;
            return new TopPlayerStatDto(rs.getString("participant_name"), p, w, pct);
        }, args);

        return new AnalyticsDashboardDto(
                orgId, tournamentId, scopeTitle, totalTournaments, totalRegs, totalMatches,
                completedMatches, completionPct, certsIssued, collectionMinor,
                catRows, roundRows, statusRows, topPlayers
        );
    }

    private long scalar(String sql, Object[] args) {
        Long val = jdbcTemplate.queryForObject(sql, Long.class, args);
        return val != null ? val : 0L;
    }
}
