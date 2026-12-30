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

    public record DashboardInsightsDto(
            long liveTournaments,
            long upcomingTournaments,
            long completedTournaments,
            long pendingRegistrations,
            long remainingMatches,
            long activeCourts,
            long todaysMatches
    ) {
    }

    public record DashboardTournamentItemDto(
            UUID id,
            String name,
            String slug,
            String status,
            String level,
            String tournamentType,
            LocalDate startDate,
            LocalDate endDate,
            long categoryCount,
            long registeredCount,
            long pendingCount,
            long checkedInCount,
            long drawCount,
            long scheduledCount,
            long matchesCount,
            long completedMatchesCount,
            long liveMatchesCount,
            long certificatesCount,
            long formFieldCount,
            boolean checkInEnabled,
            int completionPercent,
            String currentStageLabel,
            String nextActionLabel,
            String nextActionRoute
    ) {
    }

    public record DashboardLiveMatchDto(
            UUID matchId,
            UUID tournamentId,
            String tournamentName,
            String matchCode,
            String categoryName,
            String courtName,
            String player1Name,
            String player2Name,
            String scoreSummary,
            String status
    ) {
    }

    public record DashboardUpcomingMatchDto(
            UUID matchId,
            UUID tournamentId,
            String tournamentName,
            String matchCode,
            String categoryName,
            String courtName,
            String player1Name,
            String player2Name,
            Instant scheduledStart
    ) {
    }

    public record DashboardSummaryDto(
            OrganizationDto organization,
            DashboardKpisDto kpis,
            SubscriptionService.SubscriptionSummaryDto subscription,
            long unreadNotifications,
            List<TrendPointDto> activityTrend,
            List<AuditLogDto> recentActivity,
            DashboardInsightsDto insights,
            List<DashboardTournamentItemDto> tournaments,
            List<DashboardLiveMatchDto> liveMatchFeed,
            List<DashboardUpcomingMatchDto> upcomingMatches
    ) {
        public DashboardSummaryDto(
                OrganizationDto organization,
                DashboardKpisDto kpis,
                SubscriptionService.SubscriptionSummaryDto subscription,
                long unreadNotifications,
                List<TrendPointDto> activityTrend,
                List<AuditLogDto> recentActivity
        ) {
            this(organization, kpis, subscription, unreadNotifications, activityTrend, recentActivity,
                    new DashboardInsightsDto(0, 0, 0, 0, 0, 0, 0), List.of(), List.of(), List.of());
        }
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
                ? countWhere("SELECT COUNT(*) FROM players WHERE organization_id = ? AND deleted_at IS NULL", orgId)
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
                        "SELECT COUNT(*) FROM matches m JOIN tournaments t ON t.id = m.tournament_id WHERE t.organization_id = ? AND m.status IN ('LIVE', 'IN_PROGRESS', 'WARMUP')",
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

        DashboardInsightsDto insights = buildInsights(orgId, matches, completedMatches);
        List<DashboardTournamentItemDto> tournaments = loadTournamentProgress(orgId);
        List<DashboardLiveMatchDto> liveMatchFeed = loadLiveMatchFeed(orgId);
        List<DashboardUpcomingMatchDto> upcomingMatches = loadUpcomingMatches(orgId);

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
                recentActivity,
                insights,
                tournaments,
                liveMatchFeed,
                upcomingMatches
        );
    }

    private DashboardInsightsDto buildInsights(UUID orgId, long totalMatches, long completedMatches) {
        long liveT = tableExists("tournaments")
                ? countWhere("SELECT COUNT(*) FROM tournaments WHERE organization_id = ? AND status = 'IN_PROGRESS'", orgId) : 0L;
        long upcomingT = tableExists("tournaments")
                ? countWhere("SELECT COUNT(*) FROM tournaments WHERE organization_id = ? AND status IN ('DRAFT', 'PUBLISHED', 'REGISTRATION_OPEN', 'REGISTRATION_CLOSED', 'CHECK_IN_OPEN', 'DRAW_PUBLISHED', 'SCHEDULED')", orgId) : 0L;
        long completedT = tableExists("tournaments")
                ? countWhere("SELECT COUNT(*) FROM tournaments WHERE organization_id = ? AND status = 'COMPLETED'", orgId) : 0L;
        long pendingRegs = tableExists("registrations")
                ? countWhere("SELECT COUNT(*) FROM registrations WHERE organization_id = ? AND status IN ('PENDING', 'WAITLISTED', 'RESERVED')", orgId) : 0L;
        long activeCourts = (tableExists("courts") && tableExists("venues"))
                ? countWhere("SELECT COUNT(*) FROM courts c JOIN venues v ON v.id = c.venue_id WHERE v.organization_id = ? AND c.status = 'ACTIVE'", orgId) : 0L;
        long todaysMatches = (tableExists("match_schedules") && tableExists("tournaments"))
                ? countWhere("SELECT COUNT(*) FROM match_schedules ms JOIN tournaments t ON t.id = ms.tournament_id WHERE t.organization_id = ? AND DATE(ms.scheduled_start AT TIME ZONE 'UTC') = CURRENT_DATE", orgId) : 0L;
        long remainingMatches = Math.max(0L, totalMatches - completedMatches);
        return new DashboardInsightsDto(liveT, upcomingT, completedT, pendingRegs, remainingMatches, activeCourts, todaysMatches);
    }

    private List<DashboardTournamentItemDto> loadTournamentProgress(UUID orgId) {
        if (!tableExists("tournaments")) return List.of();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT t.id, t.name, t.slug, t.status, t.level, t.tournament_type, t.start_date, t.end_date,
                       t.check_in_enabled,
                       (SELECT COUNT(*) FROM tournament_categories c WHERE c.tournament_id = t.id AND c.status = 'ACTIVE') AS cat_cnt,
                       (SELECT COUNT(*) FROM registration_form_fields f WHERE f.tournament_id = t.id AND f.is_active = TRUE) AS field_cnt,
                       (SELECT COUNT(*) FROM registrations r WHERE r.tournament_id = t.id AND r.status IN ('APPROVED', 'RESERVED')) AS reg_cnt,
                       (SELECT COUNT(*) FROM registrations r WHERE r.tournament_id = t.id AND r.status IN ('PENDING', 'WAITLISTED')) AS pend_cnt,
                       (SELECT COUNT(*) FROM check_in_records ci JOIN registrations r ON r.id = ci.registration_id WHERE r.tournament_id = t.id) AS chk_cnt,
                       (SELECT COUNT(*) FROM draws d WHERE d.tournament_id = t.id AND d.status = 'PUBLISHED') AS draw_cnt,
                       (SELECT COUNT(*) FROM match_schedules ms WHERE ms.tournament_id = t.id AND ms.status = 'PUBLISHED') AS sched_cnt,
                       (SELECT COUNT(*) FROM matches m WHERE m.tournament_id = t.id AND m.is_bye = FALSE) AS match_cnt,
                       (SELECT COUNT(*) FROM matches m WHERE m.tournament_id = t.id AND m.is_bye = FALSE AND m.status = 'COMPLETED') AS done_cnt,
                       (SELECT COUNT(*) FROM matches m WHERE m.tournament_id = t.id AND m.status IN ('LIVE', 'IN_PROGRESS', 'WARMUP')) AS live_cnt,
                       (SELECT COUNT(*) FROM certificates cf WHERE cf.tournament_id = t.id AND cf.status = 'ISSUED') AS cert_cnt
                FROM tournaments t
                WHERE t.organization_id = ? AND t.deleted_at IS NULL AND t.status NOT IN ('CANCELLED', 'ARCHIVED')
                ORDER BY CASE WHEN t.status = 'IN_PROGRESS' THEN 0 WHEN t.status = 'REGISTRATION_OPEN' THEN 1 ELSE 2 END, t.updated_at DESC
                LIMIT 8
                """, orgId);

        return rows.stream().map(r -> {
            UUID tid = (UUID) r.get("id");
            String status = String.valueOf(r.get("status"));
            boolean checkInEnabled = !Boolean.FALSE.equals(r.get("check_in_enabled"));
            long catCnt = num(r.get("cat_cnt"));
            long fieldCnt = num(r.get("field_cnt"));
            long regCnt = num(r.get("reg_cnt"));
            long pendCnt = num(r.get("pend_cnt"));
            long chkCnt = num(r.get("chk_cnt"));
            long drawCnt = num(r.get("draw_cnt"));
            long schedCnt = num(r.get("sched_cnt"));
            long matchCnt = num(r.get("match_cnt"));
            long doneCnt = num(r.get("done_cnt"));
            long liveCnt = num(r.get("live_cnt"));
            long certCnt = num(r.get("cert_cnt"));

            int totalMilestones = checkInEnabled ? 11 : 10;
            int stepsDone = 1; // 1. Created
            if (catCnt > 0) stepsDone++; // 2-3. Categories & Rules
            if (fieldCnt > 0 || !"DRAFT".equals(status)) stepsDone++; // 4. Registration Form Configured
            if (!"DRAFT".equals(status) && !"PUBLISHED".equals(status)) stepsDone++; // 5. Registration Published
            if (regCnt > 0 && pendCnt == 0) stepsDone++; // 6. Players Approved
            if (drawCnt > 0) stepsDone++; // 7. Draws Published
            if (schedCnt > 0) stepsDone++; // 8. Schedule Published
            if (checkInEnabled && (chkCnt > 0 || "CHECK_IN_OPEN".equals(status) || liveCnt > 0 || doneCnt > 0)) {
                stepsDone++; // 9. Check-in Managed
            }
            if (liveCnt > 0 || doneCnt > 0) stepsDone++; // 10. Matches Started
            if (matchCnt > 0 && doneCnt == matchCnt) stepsDone++; // 11. Matches Completed / Results
            if ("COMPLETED".equals(status) && certCnt > 0) stepsDone++; // 12-14. Finalized & Certificates
            int pct = Math.min(100, (stepsDone * 100) / totalMilestones);

            String stageLabel = status.replace('_', ' ');
            String nextLabel;
            String nextRoute;
            if ("DRAFT".equals(status)) {
                nextLabel = catCnt == 0 ? "Add Categories & Rules" : "Complete Setup & Publish";
                nextRoute = "/app/tournaments/" + tid + "/wizard";
            } else if ("PUBLISHED".equals(status)) {
                nextLabel = "Open Player Registration";
                nextRoute = "/app/tournaments/" + tid + "/overview";
            } else if ("REGISTRATION_OPEN".equals(status)) {
                nextLabel = pendCnt > 0 ? "Review Pending Registrations (" + pendCnt + ")"
                        : (regCnt == 0 ? "Share Registration QR or Add Players" : "Close Registration or Generate Draws");
                nextRoute = "/app/tournaments/" + tid + "/registrations";
            } else if (pendCnt > 0 && drawCnt == 0) {
                nextLabel = "Approve Pending Players (" + pendCnt + ")";
                nextRoute = "/app/tournaments/" + tid + "/registrations";
            } else if (drawCnt == 0) {
                nextLabel = "Generate & Publish Draws";
                nextRoute = "/app/tournaments/" + tid + "/draws";
            } else if (schedCnt == 0) {
                nextLabel = "Auto-Schedule Courts & Publish";
                nextRoute = "/app/tournaments/" + tid + "/scheduling";
            } else if (checkInEnabled && chkCnt == 0 && liveCnt == 0 && doneCnt == 0 && !"IN_PROGRESS".equals(status)) {
                nextLabel = "Manage QR Check-In or Call First Match";
                nextRoute = "/app/tournaments/" + tid + "/check-in";
            } else if (doneCnt < matchCnt) {
                nextLabel = liveCnt > 0 ? "Score Live Matches (" + liveCnt + " active)" : "Call Next Match to Court";
                nextRoute = liveCnt > 0 ? "/app/scoring" : "/app/tournaments/" + tid + "/operations";
            } else if (!"COMPLETED".equals(status)) {
                nextLabel = "Finalize Podium & Standings";
                nextRoute = "/app/tournaments/" + tid + "/results";
            } else if (certCnt == 0) {
                nextLabel = "Customize & Issue Certificates";
                nextRoute = "/app/tournaments/" + tid + "/certificates";
            } else {
                nextLabel = "View Certificates & Reports";
                nextRoute = "/app/tournaments/" + tid + "/certificates";
            }

            return new DashboardTournamentItemDto(
                    tid,
                    (String) r.get("name"),
                    (String) r.get("slug"),
                    status,
                    String.valueOf(r.get("level")),
                    String.valueOf(r.get("tournament_type")),
                    r.get("start_date") != null ? LocalDate.parse(r.get("start_date").toString()) : null,
                    r.get("end_date") != null ? LocalDate.parse(r.get("end_date").toString()) : null,
                    catCnt, regCnt, pendCnt, chkCnt, drawCnt, schedCnt, matchCnt, doneCnt, liveCnt, certCnt,
                    fieldCnt, checkInEnabled,
                    pct, stageLabel, nextLabel, nextRoute
            );
        }).toList();
    }

    private List<DashboardLiveMatchDto> loadLiveMatchFeed(UUID orgId) {
        if (!tableExists("matches") || !tableExists("tournaments")) return List.of();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT m.id, m.tournament_id, t.name AS t_name, m.match_code, c.name AS cat_name,
                       ct.name AS court_name, m.score_summary, m.status
                FROM matches m
                JOIN tournaments t ON t.id = m.tournament_id
                JOIN tournament_categories c ON c.id = m.category_id
                LEFT JOIN match_schedules ms ON ms.match_id = m.id
                LEFT JOIN courts ct ON ct.id = ms.court_id
                WHERE t.organization_id = ? AND m.status IN ('IN_PROGRESS', 'WARMUP', 'CALLED', 'LIVE')
                ORDER BY m.updated_at DESC
                LIMIT 6
                """, orgId);
        return rows.stream().map(r -> {
            UUID mid = (UUID) r.get("id");
            List<String> ps = jdbcTemplate.queryForList(
                    "SELECT display_name FROM match_participants WHERE match_id = ? ORDER BY slot_number ASC",
                    String.class, mid);
            return new DashboardLiveMatchDto(
                    mid, (UUID) r.get("tournament_id"), (String) r.get("t_name"),
                    (String) r.get("match_code"), (String) r.get("cat_name"), (String) r.get("court_name"),
                    ps.size() >= 1 ? ps.get(0) : "TBD", ps.size() >= 2 ? ps.get(1) : "TBD",
                    (String) r.get("score_summary"), (String) r.get("status")
            );
        }).toList();
    }

    private List<DashboardUpcomingMatchDto> loadUpcomingMatches(UUID orgId) {
        if (!tableExists("match_schedules") || !tableExists("matches")) return List.of();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT m.id, m.tournament_id, t.name AS t_name, m.match_code, c.name AS cat_name,
                       ct.name AS court_name, ms.scheduled_start
                FROM match_schedules ms
                JOIN matches m ON m.id = ms.match_id
                JOIN tournaments t ON t.id = m.tournament_id
                JOIN tournament_categories c ON c.id = m.category_id
                JOIN courts ct ON ct.id = ms.court_id
                WHERE t.organization_id = ? AND m.status IN ('PENDING', 'READY', 'SCHEDULED', 'CHECKED_IN')
                ORDER BY ms.scheduled_start ASC
                LIMIT 6
                """, orgId);
        return rows.stream().map(r -> {
            UUID mid = (UUID) r.get("id");
            List<String> ps = jdbcTemplate.queryForList(
                    "SELECT display_name FROM match_participants WHERE match_id = ? ORDER BY slot_number ASC",
                    String.class, mid);
            Object schedObj = r.get("scheduled_start");
            Instant schedAt = schedObj instanceof java.sql.Timestamp ts ? ts.toInstant()
                    : schedObj instanceof Instant inst ? inst : null;
            return new DashboardUpcomingMatchDto(
                    mid, (UUID) r.get("tournament_id"), (String) r.get("t_name"),
                    (String) r.get("match_code"), (String) r.get("cat_name"), (String) r.get("court_name"),
                    ps.size() >= 1 ? ps.get(0) : "TBD", ps.size() >= 2 ? ps.get(1) : "TBD",
                    schedAt
            );
        }).toList();
    }

    private long num(Object val) {
        return val instanceof Number n ? n.longValue() : 0L;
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
