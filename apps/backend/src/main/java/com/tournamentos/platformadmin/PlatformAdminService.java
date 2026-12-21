package com.tournamentos.platformadmin;

import com.tournamentos.audit.AuditService;
import com.tournamentos.shared.AuthenticatedPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.lang.management.ManagementFactory;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/**
 * Platform Super Admin service covering cross-tenant oversight, audited support inspection,
 * organization suspension/reactivation, versioned non-corrupting plan edits, financial logs, and health diagnostics.
 */
@Service
public class PlatformAdminService {

    private final JdbcTemplate jdbc;
    private final AuditService auditService;

    PlatformAdminService(JdbcTemplate jdbc, AuditService auditService) {
        this.jdbc = jdbc;
        this.auditService = auditService;
    }

    public record PlanBreakdownDto(String planCode, String planName, long activeSubscribers) {}

    public record PlatformOverviewDto(
            long totalOrganizations,
            long activeOrganizations,
            long suspendedOrganizations,
            long totalUsers,
            long totalTournaments,
            long activeOrPublishedTournaments,
            long totalRegistrations,
            long grossPaidMinor,
            long failedReportJobs,
            long pendingOutboxEvents,
            List<PlanBreakdownDto> planBreakdown
    ) {}

    public record AdminOrganizationSummaryDto(
            UUID id,
            String name,
            String slug,
            String orgType,
            String country,
            String status,
            String suspendedReason,
            Instant suspendedAt,
            Instant createdAt,
            String planCode,
            String subscriptionStatus,
            long tournamentCount,
            long registrationCount
    ) {}

    public record AdminOrgMemberDto(
            UUID userId,
            String fullName,
            String email,
            String roleCode,
            String status,
            Instant joinedAt
    ) {}

    public record AdminOrgTournamentDto(
            UUID id,
            String name,
            String slug,
            String status,
            String startDate,
            long registrationCount
    ) {}

    public record AdminOrgContractedEntitlementDto(
            String key,
            Long limitValue,
            boolean enabled
    ) {}

    public record AdminOrgSubscriptionDto(
            UUID subscriptionId,
            UUID planId,
            String planCode,
            String planName,
            int planVersion,
            long contractedPriceMinor,
            String currency,
            String status,
            Instant currentPeriodStart,
            Instant currentPeriodEnd,
            List<AdminOrgContractedEntitlementDto> entitlements
    ) {}

    public record AdminOrganizationDetailDto(
            AdminOrganizationSummaryDto summary,
            String contactEmail,
            String contactPhone,
            String timezone,
            AdminOrgSubscriptionDto subscription,
            List<AdminOrgMemberDto> members,
            List<AdminOrgTournamentDto> tournaments,
            List<AdminTransactionDto> recentTransactions
    ) {}

    public record AdminPlanEntitlementInput(String key, Long limitValue, boolean enabled) {}

    public record AdminPlanDto(
            UUID id,
            String code,
            String name,
            String description,
            String billingCycle,
            long priceMinor,
            String currency,
            int trialDays,
            int graceDays,
            boolean active,
            boolean publicPlan,
            int sortOrder,
            int planVersion,
            UUID supersededBy,
            long activeSubscribers,
            List<AdminPlanEntitlementInput> entitlements
    ) {}

    public record UpdatePlanRequest(
            String name,
            String description,
            String billingCycle,
            long priceMinor,
            int trialDays,
            int graceDays,
            boolean publicPlan,
            List<AdminPlanEntitlementInput> entitlements
    ) {}

    public record SuspendOrganizationRequest(String reason) {}

    public record AdminTransactionDto(
            UUID id,
            UUID organizationId,
            String organizationName,
            String domain,
            String gatewayOrderId,
            String payerEmail,
            long amountMinor,
            String currency,
            String status,
            Instant createdAt
    ) {}

    public record AdminAuditEntryDto(
            UUID id,
            UUID organizationId,
            String organizationName,
            UUID actorUserId,
            String actorEmail,
            String action,
            String resourceType,
            String resourceId,
            String correlationId,
            String metadataJson,
            Instant createdAt
    ) {}

    public record AdminJobDiagnosticDto(
            UUID id,
            String jobType,
            UUID organizationId,
            String organizationName,
            String title,
            String status,
            String errorMessage,
            Instant createdAt
    ) {}

    public record PlatformHealthDto(
            String databaseStatus,
            long uptimeSeconds,
            long heapUsedMb,
            long heapMaxMb,
            long totalReportJobs,
            long failedReportJobs,
            long pendingOutboxEvents,
            List<AdminJobDiagnosticDto> jobs
    ) {}

    @Transactional(readOnly = true)
    public PlatformOverviewDto getOverview() {
        long totalOrgs = queryLong("SELECT COUNT(*) FROM organizations");
        long activeOrgs = queryLong("SELECT COUNT(*) FROM organizations WHERE status = 'ACTIVE'");
        long suspendedOrgs = queryLong("SELECT COUNT(*) FROM organizations WHERE status = 'SUSPENDED'");
        long totalUsers = queryLong("SELECT COUNT(*) FROM users");
        long totalTournaments = queryLong("SELECT COUNT(*) FROM tournaments");
        long activeTournaments = queryLong("SELECT COUNT(*) FROM tournaments WHERE status IN ('PUBLISHED', 'LIVE')");
        long totalRegistrations = queryLong("SELECT COUNT(*) FROM registrations");
        long grossPaidMinor = queryLong("SELECT COALESCE(SUM(amount_minor), 0) FROM payment_orders WHERE status = 'PAID'");
        long failedReportJobs = queryLong("SELECT COUNT(*) FROM report_jobs WHERE status = 'FAILED'");
        long pendingOutbox = queryLong("SELECT COUNT(*) FROM outbox_events WHERE published_at IS NULL");

        List<PlanBreakdownDto> breakdown = jdbc.query("""
                SELECT sp.code, sp.name, COUNT(s.id) AS cnt
                FROM subscription_plans sp
                LEFT JOIN subscriptions s ON s.plan_id = sp.id AND s.status IN ('ACTIVE', 'TRIAL', 'GRACE')
                WHERE sp.is_active = TRUE
                GROUP BY sp.code, sp.name, sp.sort_order
                ORDER BY sp.sort_order ASC
                """, (rs, idx) -> new PlanBreakdownDto(
                rs.getString("code"),
                rs.getString("name"),
                rs.getLong("cnt")
        ));

        return new PlatformOverviewDto(
                totalOrgs, activeOrgs, suspendedOrgs, totalUsers,
                totalTournaments, activeTournaments, totalRegistrations,
                grossPaidMinor, failedReportJobs, pendingOutbox, breakdown
        );
    }

    @Transactional(readOnly = true)
    public List<AdminOrganizationSummaryDto> listOrganizations(String query, String statusFilter) {
        String q = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        String st = statusFilter == null ? "" : statusFilter.trim().toUpperCase(Locale.ROOT);
        return jdbc.query("""
                SELECT o.id, o.name, o.slug, o.org_type, o.country, o.status,
                       o.suspended_reason, o.suspended_at, o.created_at,
                       (SELECT sp.code FROM subscriptions s JOIN subscription_plans sp ON sp.id = s.plan_id
                        WHERE s.organization_id = o.id ORDER BY s.created_at DESC LIMIT 1) AS plan_code,
                       (SELECT s.status FROM subscriptions s
                        WHERE s.organization_id = o.id ORDER BY s.created_at DESC LIMIT 1) AS sub_status,
                       (SELECT COUNT(*) FROM tournaments t WHERE t.organization_id = o.id) AS t_cnt,
                       (SELECT COUNT(*) FROM registrations r WHERE r.organization_id = o.id) AS r_cnt
                FROM organizations o
                ORDER BY o.created_at DESC
                LIMIT 200
                """, (rs, idx) -> new AdminOrganizationSummaryDto(
                rs.getObject("id", UUID.class),
                rs.getString("name"),
                rs.getString("slug"),
                rs.getString("org_type"),
                rs.getString("country"),
                rs.getString("status"),
                rs.getString("suspended_reason"),
                toInstant(rs.getTimestamp("suspended_at")),
                toInstant(rs.getTimestamp("created_at")),
                rs.getString("plan_code"),
                rs.getString("sub_status"),
                rs.getLong("t_cnt"),
                rs.getLong("r_cnt")
        )).stream()
                .filter(o -> q.isEmpty() || o.name().toLowerCase(Locale.ROOT).contains(q)
                        || o.slug().toLowerCase(Locale.ROOT).contains(q)
                        || o.country().toLowerCase(Locale.ROOT).contains(q))
                .filter(o -> st.isEmpty() || st.equals(o.status().toUpperCase(Locale.ROOT)))
                .toList();
    }

    @Transactional
    public AdminOrganizationDetailDto inspectOrganization(UUID orgId, AuthenticatedPrincipal admin) {
        AdminOrganizationSummaryDto summary = listOrganizations("", "").stream()
                .filter(o -> o.id().equals(orgId))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Organization not found."));

        var orgMeta = jdbc.query("""
                SELECT contact_email, contact_phone, timezone FROM organizations WHERE id = ?
                """, (rs, idx) -> new String[]{
                rs.getString("contact_email"),
                rs.getString("contact_phone"),
                rs.getString("timezone")
        }, orgId).stream().findFirst().orElse(new String[]{null, null, "UTC"});

        AdminOrgSubscriptionDto sub = jdbc.query("""
                SELECT s.id AS sub_id, s.plan_id, sp.code, sp.name, sp.plan_version,
                       sp.price_minor, sp.currency, s.status, s.current_period_start, s.current_period_end
                FROM subscriptions s
                JOIN subscription_plans sp ON sp.id = s.plan_id
                WHERE s.organization_id = ?
                ORDER BY s.created_at DESC
                LIMIT 1
                """, (rs, idx) -> {
            UUID planId = rs.getObject("plan_id", UUID.class);
            List<AdminOrgContractedEntitlementDto> ents = jdbc.query("""
                    SELECT entitlement_key, limit_value, is_enabled
                    FROM plan_entitlements WHERE plan_id = ? ORDER BY entitlement_key ASC
                    """, (er, ei) -> new AdminOrgContractedEntitlementDto(
                    er.getString("entitlement_key"),
                    (Long) er.getObject("limit_value"),
                    er.getBoolean("is_enabled")
            ), planId);
            return new AdminOrgSubscriptionDto(
                    rs.getObject("sub_id", UUID.class),
                    planId,
                    rs.getString("code"),
                    rs.getString("name"),
                    rs.getInt("plan_version"),
                    rs.getLong("price_minor"),
                    rs.getString("currency"),
                    rs.getString("status"),
                    toInstant(rs.getTimestamp("current_period_start")),
                    toInstant(rs.getTimestamp("current_period_end")),
                    ents
            );
        }, orgId).stream().findFirst().orElse(null);

        List<AdminOrgMemberDto> members = jdbc.query("""
                SELECT u.id, u.full_name, u.email, r.code AS role_code, m.status, m.created_at
                FROM organization_memberships m
                JOIN users u ON u.id = m.user_id
                JOIN roles r ON r.id = m.role_id
                WHERE m.organization_id = ?
                ORDER BY m.created_at ASC
                """, (rs, idx) -> new AdminOrgMemberDto(
                rs.getObject("id", UUID.class),
                rs.getString("full_name"),
                rs.getString("email"),
                rs.getString("role_code"),
                rs.getString("status"),
                toInstant(rs.getTimestamp("created_at"))
        ), orgId);

        List<AdminOrgTournamentDto> tournaments = jdbc.query("""
                SELECT t.id, t.name, t.slug, t.status, t.start_date,
                       (SELECT COUNT(*) FROM registrations r WHERE r.tournament_id = t.id) AS r_cnt
                FROM tournaments t
                WHERE t.organization_id = ?
                ORDER BY t.created_at DESC
                LIMIT 50
                """, (rs, idx) -> new AdminOrgTournamentDto(
                rs.getObject("id", UUID.class),
                rs.getString("name"),
                rs.getString("slug"),
                rs.getString("status"),
                rs.getString("start_date"),
                rs.getLong("r_cnt")
        ), orgId);

        List<AdminTransactionDto> txns = jdbc.query("""
                SELECT po.id, po.organization_id, o.name AS org_name, po.domain, po.gateway_order_id,
                       po.payer_email, po.amount_minor, po.currency, po.status, po.created_at
                FROM payment_orders po
                JOIN organizations o ON o.id = po.organization_id
                WHERE po.organization_id = ?
                ORDER BY po.created_at DESC
                LIMIT 25
                """, (rs, idx) -> mapTransaction(rs), orgId);

        auditService.record(
                orgId,
                admin.userId(),
                "PLATFORM_SUPPORT_ACCESS",
                "ORGANIZATION",
                orgId.toString(),
                "{\"mode\":\"READ_ONLY\",\"actorEmail\":\"" + escapeJson(admin.email()) + "\"}"
        );

        return new AdminOrganizationDetailDto(summary, orgMeta[0], orgMeta[1], orgMeta[2], sub, members, tournaments, txns);
    }

    @Transactional
    public AdminOrganizationSummaryDto suspendOrganization(UUID orgId, String reason, AuthenticatedPrincipal admin) {
        if (reason == null || reason.trim().length() < 5) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A documented suspension reason (min 5 characters) is required.");
        }
        String trimmed = reason.trim();
        int updated = jdbc.update("""
                UPDATE organizations
                SET status = 'SUSPENDED', suspended_reason = ?, suspended_at = NOW(), suspended_by = ?, updated_at = NOW()
                WHERE id = ?
                """, trimmed, admin.userId(), orgId);
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Organization not found.");
        }
        auditService.record(
                orgId,
                admin.userId(),
                "PLATFORM_ORG_SUSPENDED",
                "ORGANIZATION",
                orgId.toString(),
                "{\"reason\":\"" + escapeJson(trimmed) + "\"}"
        );
        return listOrganizations("", "").stream()
                .filter(o -> o.id().equals(orgId))
                .findFirst()
                .orElseThrow();
    }

    @Transactional
    public AdminOrganizationSummaryDto reactivateOrganization(UUID orgId, AuthenticatedPrincipal admin) {
        int updated = jdbc.update("""
                UPDATE organizations
                SET status = 'ACTIVE', suspended_reason = NULL, suspended_at = NULL, suspended_by = NULL, updated_at = NOW()
                WHERE id = ?
                """, orgId);
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Organization not found.");
        }
        auditService.record(
                orgId,
                admin.userId(),
                "PLATFORM_ORG_REACTIVATED",
                "ORGANIZATION",
                orgId.toString(),
                "{\"restoredBy\":\"" + escapeJson(admin.email()) + "\"}"
        );
        return listOrganizations("", "").stream()
                .filter(o -> o.id().equals(orgId))
                .findFirst()
                .orElseThrow();
    }

    @Transactional(readOnly = true)
    public List<AdminPlanDto> listPlans() {
        return jdbc.query("""
                SELECT sp.id, sp.code, sp.name, sp.description, sp.billing_cycle, sp.price_minor, sp.currency,
                       sp.trial_days, sp.grace_days, sp.is_active, sp.is_public, sp.sort_order,
                       sp.plan_version, sp.superseded_by,
                       (SELECT COUNT(*) FROM subscriptions s WHERE s.plan_id = sp.id AND s.status IN ('ACTIVE', 'TRIAL', 'GRACE')) AS sub_cnt
                FROM subscription_plans sp
                ORDER BY sp.is_active DESC, sp.sort_order ASC, sp.plan_version DESC
                """, (rs, idx) -> {
            UUID planId = rs.getObject("id", UUID.class);
            List<AdminPlanEntitlementInput> ents = jdbc.query("""
                    SELECT entitlement_key, limit_value, is_enabled
                    FROM plan_entitlements WHERE plan_id = ? ORDER BY entitlement_key ASC
                    """, (er, ei) -> new AdminPlanEntitlementInput(
                    er.getString("entitlement_key"),
                    (Long) er.getObject("limit_value"),
                    er.getBoolean("is_enabled")
            ), planId);
            return new AdminPlanDto(
                    planId,
                    rs.getString("code"),
                    rs.getString("name"),
                    rs.getString("description"),
                    rs.getString("billing_cycle"),
                    rs.getLong("price_minor"),
                    rs.getString("currency"),
                    rs.getInt("trial_days"),
                    rs.getInt("grace_days"),
                    rs.getBoolean("is_active"),
                    rs.getBoolean("is_public"),
                    rs.getInt("sort_order"),
                    rs.getInt("plan_version"),
                    rs.getObject("superseded_by", UUID.class),
                    rs.getLong("sub_cnt"),
                    ents
            );
        });
    }

    /**
     * Non-corrupting versioned plan update:
     * If any subscription (past or active) references the target plan row, the existing plan and its entitlements
     * remain frozen in place (marked inactive + superseded_by newPlanId), preserving active subscriber contracts
     * until explicit renewal or plan change. A brand new active version row is inserted for future checkouts.
     */
    @Transactional
    public AdminPlanDto updatePlan(UUID planId, UpdatePlanRequest req, AuthenticatedPrincipal admin) {
        if (req.priceMinor() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Price cannot be negative.");
        }
        if (req.name() == null || req.name().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Plan name is required.");
        }

        AdminPlanDto current = listPlans().stream()
                .filter(p -> p.id().equals(planId))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Subscription plan not found."));

        if (!current.active()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot edit an already superseded plan version.");
        }

        long attachedSubscribers = queryLong("SELECT COUNT(*) FROM subscriptions WHERE plan_id = ?", planId);
        UUID targetPlanId;
        int nextVersion = current.planVersion() + 1;
        String billingCycle = req.billingCycle() != null && !req.billingCycle().isBlank()
                ? req.billingCycle().trim().toUpperCase(Locale.ROOT)
                : current.billingCycle();

        if (attachedSubscribers > 0) {
            // Preserve existing subscribers' contracted price & entitlements immutably on old planId!
            // 1. Deactivate old plan first to release uk_subscription_plans_active_code unique slot
            // 2. Insert new version row
            // 3. Link superseded_by FK once targetPlanId exists
            targetPlanId = UUID.randomUUID();
            jdbc.update("""
                    UPDATE subscription_plans
                    SET is_active = FALSE, is_public = FALSE, updated_at = NOW()
                    WHERE id = ?
                    """, planId);

            jdbc.update("""
                    INSERT INTO subscription_plans
                        (id, code, name, description, billing_cycle, price_minor, currency, trial_days, grace_days,
                         is_active, is_public, sort_order, plan_version, superseded_by, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, ?, ?, ?, NULL, NOW(), NOW())
                    """,
                    targetPlanId, current.code(), req.name().trim(),
                    req.description() != null ? req.description().trim() : current.description(),
                    billingCycle, req.priceMinor(), current.currency(),
                    Math.max(0, req.trialDays()), Math.max(0, req.graceDays()),
                    req.publicPlan(), current.sortOrder(), nextVersion
            );

            jdbc.update("""
                    UPDATE subscription_plans
                    SET superseded_by = ?
                    WHERE id = ?
                    """, targetPlanId, planId);
        } else {
            targetPlanId = planId;
            jdbc.update("""
                    UPDATE subscription_plans
                    SET name = ?, description = ?, billing_cycle = ?, price_minor = ?,
                        trial_days = ?, grace_days = ?, is_public = ?, plan_version = ?, updated_at = NOW()
                    WHERE id = ?
                    """,
                    req.name().trim(),
                    req.description() != null ? req.description().trim() : current.description(),
                    billingCycle, req.priceMinor(),
                    Math.max(0, req.trialDays()), Math.max(0, req.graceDays()),
                    req.publicPlan(), nextVersion, planId
            );
            jdbc.update("DELETE FROM plan_entitlements WHERE plan_id = ?", planId);
        }

        List<AdminPlanEntitlementInput> entitlements = req.entitlements() != null && !req.entitlements().isEmpty()
                ? req.entitlements()
                : current.entitlements();
        for (AdminPlanEntitlementInput ent : entitlements) {
            jdbc.update("""
                    INSERT INTO plan_entitlements (id, plan_id, entitlement_key, limit_value, is_enabled)
                    VALUES (?, ?, ?, ?, ?)
                    """, UUID.randomUUID(), targetPlanId, ent.key().trim(), ent.limitValue(), ent.enabled());
        }

        auditService.record(
                null,
                admin.userId(),
                "PLATFORM_PLAN_VERSION_PUBLISHED",
                "SUBSCRIPTION_PLAN",
                targetPlanId.toString(),
                "{\"code\":\"" + escapeJson(current.code()) + "\",\"version\":" + nextVersion
                        + ",\"preservedLegacySubscribers\":" + attachedSubscribers + "}"
        );

        return listPlans().stream()
                .filter(p -> p.id().equals(targetPlanId))
                .findFirst()
                .orElseThrow();
    }

    @Transactional(readOnly = true)
    public List<AdminTransactionDto> listTransactions() {
        return jdbc.query("""
                SELECT po.id, po.organization_id, o.name AS org_name, po.domain, po.gateway_order_id,
                       po.payer_email, po.amount_minor, po.currency, po.status, po.created_at
                FROM payment_orders po
                JOIN organizations o ON o.id = po.organization_id
                ORDER BY po.created_at DESC
                LIMIT 150
                """, (rs, idx) -> mapTransaction(rs));
    }

    @Transactional(readOnly = true)
    public List<AdminAuditEntryDto> listAuditLogs(String actionFilter) {
        String act = actionFilter == null ? "" : actionFilter.trim().toUpperCase(Locale.ROOT);
        return jdbc.query("""
                SELECT a.id, a.organization_id, o.name AS org_name, a.actor_user_id, u.email AS actor_email,
                       a.action, a.resource_type, a.resource_id, a.correlation_id, a.metadata_json, a.created_at
                FROM audit_logs a
                LEFT JOIN organizations o ON o.id = a.organization_id
                LEFT JOIN users u ON u.id = a.actor_user_id
                ORDER BY a.created_at DESC
                LIMIT 150
                """, (rs, idx) -> new AdminAuditEntryDto(
                rs.getObject("id", UUID.class),
                rs.getObject("organization_id", UUID.class),
                rs.getString("org_name"),
                rs.getObject("actor_user_id", UUID.class),
                rs.getString("actor_email"),
                rs.getString("action"),
                rs.getString("resource_type"),
                rs.getString("resource_id"),
                rs.getString("correlation_id"),
                rs.getString("metadata_json"),
                toInstant(rs.getTimestamp("created_at"))
        )).stream()
                .filter(e -> act.isEmpty() || e.action().toUpperCase(Locale.ROOT).contains(act))
                .toList();
    }

    @Transactional(readOnly = true)
    public PlatformHealthDto getHealthDiagnostics() {
        String dbOk = queryLong("SELECT 1") == 1 ? "UP" : "DEGRADED";
        long uptimeSeconds = ManagementFactory.getRuntimeMXBean().getUptime() / 1000L;
        Runtime rt = Runtime.getRuntime();
        long heapUsedMb = (rt.totalMemory() - rt.freeMemory()) / (1024L * 1024L);
        long heapMaxMb = rt.maxMemory() / (1024L * 1024L);

        long totalReports = queryLong("SELECT COUNT(*) FROM report_jobs");
        long failedReports = queryLong("SELECT COUNT(*) FROM report_jobs WHERE status = 'FAILED'");
        long pendingOutbox = queryLong("SELECT COUNT(*) FROM outbox_events WHERE published_at IS NULL");

        List<AdminJobDiagnosticDto> jobs = jdbc.query("""
                SELECT r.id, 'REPORT_JOB' AS job_type, r.organization_id, o.name AS org_name,
                       (r.report_type || ' (' || r.format || ')') AS title, r.status, r.error_message, r.created_at
                FROM report_jobs r
                JOIN organizations o ON o.id = r.organization_id
                ORDER BY r.created_at DESC
                LIMIT 50
                """, (rs, idx) -> new AdminJobDiagnosticDto(
                rs.getObject("id", UUID.class),
                rs.getString("job_type"),
                rs.getObject("organization_id", UUID.class),
                rs.getString("org_name"),
                rs.getString("title"),
                rs.getString("status"),
                rs.getString("error_message"),
                toInstant(rs.getTimestamp("created_at"))
        ));

        return new PlatformHealthDto(
                dbOk, uptimeSeconds, heapUsedMb, heapMaxMb,
                totalReports, failedReports, pendingOutbox, jobs
        );
    }

    @Transactional
    public void retryJob(String jobType, UUID jobId, AuthenticatedPrincipal admin) {
        if ("REPORT_JOB".equalsIgnoreCase(jobType)) {
            int updated = jdbc.update("""
                    UPDATE report_jobs SET status = 'PENDING', error_message = NULL WHERE id = ?
                    """, jobId);
            if (updated == 0) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Report job not found.");
            }
        } else if ("OUTBOX_EVENT".equalsIgnoreCase(jobType)) {
            int updated = jdbc.update("""
                    UPDATE outbox_events SET published_at = NOW() WHERE id = ?
                    """, jobId);
            if (updated == 0) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Outbox event not found.");
            }
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported job type: " + jobType);
        }

        auditService.record(
                null,
                admin.userId(),
                "PLATFORM_JOB_RETRIED",
                jobType.toUpperCase(Locale.ROOT),
                jobId.toString(),
                "{\"actorEmail\":\"" + escapeJson(admin.email()) + "\"}"
        );
    }

    public record MarketingCouponDto(
            UUID id,
            String code,
            String title,
            String description,
            String scope,
            String discountType,
            long discountValue,
            Integer maxRedemptions,
            int usedCount,
            Instant expiresAt,
            boolean active,
            Instant createdAt
    ) {}

    public record CreateCouponRequest(
            String code,
            String title,
            String description,
            String scope,
            String discountType,
            long discountValue,
            Integer maxRedemptions,
            Instant expiresAt
    ) {}

    @Transactional(readOnly = true)
    public List<MarketingCouponDto> listCoupons() {
        return jdbc.query("""
                SELECT id, code, title, description, scope, discount_type, discount_value,
                       max_redemptions, used_count, expires_at, is_active, created_at
                FROM marketing_coupons
                ORDER BY created_at DESC
                """, (rs, idx) -> new MarketingCouponDto(
                rs.getObject("id", UUID.class),
                rs.getString("code"),
                rs.getString("title"),
                rs.getString("description"),
                rs.getString("scope"),
                rs.getString("discount_type"),
                rs.getLong("discount_value"),
                (Integer) rs.getObject("max_redemptions"),
                rs.getInt("used_count"),
                toInstant(rs.getTimestamp("expires_at")),
                rs.getBoolean("is_active"),
                toInstant(rs.getTimestamp("created_at"))
        ));
    }

    @Transactional
    public MarketingCouponDto createCoupon(CreateCouponRequest req, AuthenticatedPrincipal admin) {
        if (req.title() == null || req.title().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Offer title is required.");
        }
        String rawCode = (req.code() != null && !req.code().isBlank())
                ? req.code().trim().toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9_-]", "")
                : "TOS-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase(Locale.ROOT);
        if (rawCode.length() < 4 || rawCode.length() > 40) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Coupon code must be between 4 and 40 characters.");
        }

        Long existing = queryLong("SELECT COUNT(*) FROM marketing_coupons WHERE UPPER(code) = ?", rawCode);
        if (existing > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Coupon code already exists: " + rawCode);
        }

        String scope = req.scope() != null && !req.scope().isBlank() ? req.scope().trim().toUpperCase(Locale.ROOT) : "ALL";
        if (!List.of("SUBSCRIPTION", "ENTRY_FEE", "ALL").contains(scope)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "scope must be SUBSCRIPTION, ENTRY_FEE, or ALL.");
        }

        String discountType = req.discountType() != null && !req.discountType().isBlank()
                ? req.discountType().trim().toUpperCase(Locale.ROOT) : "FREE_100";
        if (!List.of("FREE_100", "PERCENT", "FLAT_MINOR").contains(discountType)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "discountType must be FREE_100, PERCENT, or FLAT_MINOR.");
        }

        long discountValue = "FREE_100".equals(discountType) ? 100L : Math.max(0L, req.discountValue());
        if ("PERCENT".equals(discountType) && (discountValue < 1 || discountValue > 100)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Percentage discount must be between 1 and 100.");
        }

        UUID couponId = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO marketing_coupons
                    (id, code, title, description, scope, discount_type, discount_value, max_redemptions, expires_at, is_active, created_by_user_id)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, ?)
                """,
                couponId, rawCode, req.title().trim(),
                req.description() != null ? req.description().trim() : null,
                scope, discountType, discountValue, req.maxRedemptions(),
                req.expiresAt() != null ? Timestamp.from(req.expiresAt()) : null,
                admin.userId()
        );

        auditService.record(
                null,
                admin.userId(),
                "PLATFORM_COUPON_CREATED",
                "MARKETING_COUPON",
                couponId.toString(),
                "{\"code\":\"" + escapeJson(rawCode) + "\",\"scope\":\"" + scope + "\",\"discountType\":\"" + discountType + "\"}"
        );
        return listCoupons().stream().filter(c -> c.id().equals(couponId)).findFirst().orElseThrow();
    }

    @Transactional
    public MarketingCouponDto toggleCoupon(UUID couponId, AuthenticatedPrincipal admin) {
        int updated = jdbc.update("""
                UPDATE marketing_coupons SET is_active = NOT is_active WHERE id = ?
                """, couponId);
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Marketing coupon not found.");
        }
        MarketingCouponDto updatedDto = listCoupons().stream().filter(c -> c.id().equals(couponId)).findFirst().orElseThrow();
        auditService.record(
                null,
                admin.userId(),
                updatedDto.active() ? "PLATFORM_COUPON_ACTIVATED" : "PLATFORM_COUPON_PAUSED",
                "MARKETING_COUPON",
                couponId.toString(),
                "{\"code\":\"" + escapeJson(updatedDto.code()) + "\"}"
        );
        return updatedDto;
    }

    private AdminTransactionDto mapTransaction(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new AdminTransactionDto(
                rs.getObject("id", UUID.class),
                rs.getObject("organization_id", UUID.class),
                rs.getString("org_name"),
                rs.getString("domain"),
                rs.getString("gateway_order_id"),
                rs.getString("payer_email"),
                rs.getLong("amount_minor"),
                rs.getString("currency"),
                rs.getString("status"),
                toInstant(rs.getTimestamp("created_at"))
        );
    }

    private long queryLong(String sql, Object... args) {
        Long val = jdbc.queryForObject(sql, Long.class, args);
        return val == null ? 0L : val;
    }

    private static Instant toInstant(Timestamp ts) {
        return ts == null ? null : ts.toInstant();
    }

    private static String escapeJson(String raw) {
        return raw == null ? "" : raw.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
