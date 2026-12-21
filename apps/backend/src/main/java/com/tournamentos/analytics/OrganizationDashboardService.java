package com.tournamentos.analytics;

import com.tournamentos.audit.AuditLogDto;
import com.tournamentos.audit.AuditService;
import com.tournamentos.notifications.NotificationService;
import com.tournamentos.organizations.OrganizationDto;
import com.tournamentos.organizations.OrganizationService;
import com.tournamentos.subscriptions.SubscriptionService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class OrganizationDashboardService {

    private final JdbcTemplate jdbcTemplate;
    private final OrganizationService organizationService;
    private final SubscriptionService subscriptionService;
    private final AuditService auditService;
    private final NotificationService notificationService;

    OrganizationDashboardService(
            JdbcTemplate jdbcTemplate,
            OrganizationService organizationService,
            SubscriptionService subscriptionService,
            AuditService auditService,
            NotificationService notificationService
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.organizationService = organizationService;
        this.subscriptionService = subscriptionService;
        this.auditService = auditService;
        this.notificationService = notificationService;
    }

    public record DashboardKpisDto(
            long activeTournaments,
            long totalRegistrations,
            long players,
            long categories,
            long courts,
            long venues,
            long matches,
            long completedMatches,
            long liveMatches,
            long teamMembers,
            long pendingInvitations
    ) {
    }

    public record TrendPointDto(
            String dateLabel,
            long events,
            long registrations
    ) {
    }

    public record DashboardSummaryDto(
            OrganizationDto organization,
            DashboardKpisDto kpis,
            SubscriptionService.SubscriptionSummaryDto subscription,
            long unreadNotifications,
            List<TrendPointDto> activityTrend,
            List<AuditLogDto> recentActivity
    ) {
    }

    public record SearchHitDto(
            String type,
            String id,
            String title,
            String subtitle,
            String route
    ) {
    }

    @Transactional(readOnly = true)
    public DashboardSummaryDto getSummary(UUID orgId, UUID userId) {
        OrganizationDto org = organizationService.getOrganization(orgId);

        long teamMembers = countWhere(
                "SELECT COUNT(*) FROM organization_memberships WHERE organization_id = ? AND status = 'ACTIVE'",
                orgId
        );
        long pendingInvitations = countWhere(
                "SELECT COUNT(*) FROM invitations WHERE organization_id = ? AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > NOW()",
                orgId
        );

        long activeTournaments = tableExists("tournaments")
                ? countWhere(
                        "SELECT COUNT(*) FROM tournaments WHERE organization_id = ? AND status NOT IN ('CANCELLED', 'ARCHIVED')",
                        orgId)
                : 0L;
        long totalRegistrations = tableExists("registrations")
                ? countWhere("SELECT COUNT(*) FROM registrations WHERE organization_id = ?", orgId)
                : 0L;
        long players = tableExists("players")
                ? countWhere("SELECT COUNT(*) FROM players WHERE organization_id = ?", orgId)
                : 0L;
        long categories = tableExists("tournament_categories") && tableExists("tournaments")
                ? countWhere(
                        "SELECT COUNT(*) FROM tournament_categories c JOIN tournaments t ON t.id = c.tournament_id WHERE t.organization_id = ?",
                        orgId)
                : 0L;
        long venues = tableExists("venues")
                ? countWhere("SELECT COUNT(*) FROM venues WHERE organization_id = ?", orgId)
                : 0L;
        long courts = tableExists("courts") && tableExists("venues")
                ? countWhere(
                        "SELECT COUNT(*) FROM courts c JOIN venues v ON v.id = c.venue_id WHERE v.organization_id = ?",
                        orgId)
                : 0L;
        long matches = tableExists("matches") && tableExists("tournaments")
                ? countWhere(
                        "SELECT COUNT(*) FROM matches m JOIN tournaments t ON t.id = m.tournament_id WHERE t.organization_id = ?",
                        orgId)
                : 0L;
        long completedMatches = tableExists("matches") && tableExists("tournaments")
                ? countWhere(
                        "SELECT COUNT(*) FROM matches m JOIN tournaments t ON t.id = m.tournament_id WHERE t.organization_id = ? AND m.status = 'COMPLETED'",
                        orgId)
                : 0L;
        long liveMatches = tableExists("matches") && tableExists("tournaments")
                ? countWhere(
                        "SELECT COUNT(*) FROM matches m JOIN tournaments t ON t.id = m.tournament_id WHERE t.organization_id = ? AND m.status = 'LIVE'",
                        orgId)
                : 0L;

        DashboardKpisDto kpis = new DashboardKpisDto(
                activeTournaments,
                totalRegistrations,
                players,
                categories,
                courts,
                venues,
                matches,
                completedMatches,
                liveMatches,
                teamMembers,
                pendingInvitations
        );

        var subscription = subscriptionService.findOrganizationSubscription(orgId).orElse(null);
        long unreadNotifications = notificationService.countUnread(orgId, userId);
        List<AuditLogDto> recentActivity = auditService.listRecentForOrganization(orgId, 10);
        List<TrendPointDto> trend = computeSevenDayTrend(orgId);

        return new DashboardSummaryDto(
                org,
                kpis,
                subscription,
                unreadNotifications,
                trend,
                recentActivity
        );
    }

    @Transactional(readOnly = true)
    public List<AuditLogDto> getActivityFeed(UUID orgId, int limit) {
        return auditService.listRecentForOrganization(orgId, limit);
    }

    @Transactional(readOnly = true)
    public List<SearchHitDto> searchWorkspace(UUID orgId, String rawQuery) {
        String q = rawQuery == null ? "" : rawQuery.trim().toLowerCase(Locale.ROOT);
        if (q.isEmpty()) {
            return List.of(
                    new SearchHitDto("PAGE", "settings", "Organization Settings", "Profile, timezone & brand color", "/app/settings"),
                    new SearchHitDto("PAGE", "team", "Team & Roles", "Manage members and role permissions", "/app/team"),
                    new SearchHitDto("PAGE", "billing", "Subscription & Plans", "Inspect quotas and invoices", "/app/billing/subscription")
            );
        }

        String like = "%" + q + "%";
        List<SearchHitDto> results = new ArrayList<>();

        jdbcTemplate.query(
                """
                SELECT u.id, u.full_name, u.email, r.code
                FROM organization_memberships m
                JOIN users u ON u.id = m.user_id
                JOIN roles r ON r.id = m.role_id
                WHERE m.organization_id = ?
                  AND m.status = 'ACTIVE'
                  AND (LOWER(u.full_name) LIKE ? OR LOWER(u.email) LIKE ?)
                ORDER BY u.full_name ASC
                LIMIT 8
                """,
                rs -> {
                    results.add(new SearchHitDto(
                            "MEMBER",
                            rs.getString("id"),
                            rs.getString("full_name"),
                            rs.getString("email") + " · " + rs.getString("code"),
                            "/app/team"
                    ));
                },
                orgId,
                like,
                like
        );

        if (tableExists("tournaments")) {
            jdbcTemplate.query(
                    """
                    SELECT id, name, status
                    FROM tournaments
                    WHERE organization_id = ? AND LOWER(name) LIKE ?
                    ORDER BY created_at DESC
                    LIMIT 6
                    """,
                    rs -> {
                        results.add(new SearchHitDto(
                                "TOURNAMENT",
                                rs.getString("id"),
                                rs.getString("name"),
                                rs.getString("status"),
                                "/app/tournaments/" + rs.getString("id") + "/overview"
                        ));
                    },
                    orgId,
                    like
            );
        }

        if (tableExists("players")) {
            jdbcTemplate.query(
                    """
                    SELECT id, full_name, email
                    FROM players
                    WHERE organization_id = ? AND (LOWER(full_name) LIKE ? OR LOWER(COALESCE(email, '')) LIKE ?)
                    ORDER BY full_name ASC
                    LIMIT 6
                    """,
                    rs -> {
                        results.add(new SearchHitDto(
                                "PLAYER",
                                rs.getString("id"),
                                rs.getString("full_name"),
                                rs.getString("email"),
                                "/app/players/" + rs.getString("id")
                        ));
                    },
                    orgId,
                    like,
                    like
            );
        }

        return results;
    }

    private List<TrendPointDto> computeSevenDayTrend(UUID orgId) {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        LocalDate start = today.minusDays(6);
        Instant startInstant = start.atStartOfDay(ZoneOffset.UTC).toInstant();

        Map<LocalDate, Long> eventCounts = new HashMap<>();
        jdbcTemplate.query(
                """
                SELECT DATE(created_at AT TIME ZONE 'UTC') AS day, COUNT(*) AS cnt
                FROM audit_logs
                WHERE organization_id = ? AND created_at >= ?
                GROUP BY DATE(created_at AT TIME ZONE 'UTC')
                """,
                rs -> {
                    LocalDate day = rs.getDate("day").toLocalDate();
                    eventCounts.put(day, rs.getLong("cnt"));
                },
                orgId,
                java.sql.Timestamp.from(startInstant)
        );

        Map<LocalDate, Long> regCounts = new HashMap<>();
        if (tableExists("registrations")) {
            jdbcTemplate.query(
                    """
                    SELECT DATE(created_at AT TIME ZONE 'UTC') AS day, COUNT(*) AS cnt
                    FROM registrations
                    WHERE organization_id = ? AND created_at >= ?
                    GROUP BY DATE(created_at AT TIME ZONE 'UTC')
                    """,
                    rs -> {
                        LocalDate day = rs.getDate("day").toLocalDate();
                        regCounts.put(day, rs.getLong("cnt"));
                    },
                    orgId,
                    java.sql.Timestamp.from(startInstant)
            );
        }

        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("MMM dd", Locale.ENGLISH);
        List<TrendPointDto> points = new ArrayList<>(7);
        for (int i = 0; i < 7; i++) {
            LocalDate d = start.plusDays(i);
            points.add(new TrendPointDto(
                    d.format(fmt),
                    eventCounts.getOrDefault(d, 0L),
                    regCounts.getOrDefault(d, 0L)
            ));
        }
        return points;
    }

    private boolean tableExists(String tableName) {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name = ?",
                Integer.class,
                tableName
        );
        return count != null && count > 0;
    }

    private long countWhere(String sql, UUID orgId) {
        Long count = jdbcTemplate.queryForObject(sql, Long.class, orgId);
        return count != null ? count : 0L;
    }
}
