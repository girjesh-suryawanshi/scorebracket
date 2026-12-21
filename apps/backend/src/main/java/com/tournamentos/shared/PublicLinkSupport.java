package com.tournamentos.shared;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Shared manager for tokenized, configurable-validity, revocable public registration
 * and public live-scoring links.
 */
@Component
public class PublicLinkSupport {

    public static final String TYPE_REGISTRATION = "REGISTRATION";
    public static final String TYPE_LIVE_SCORING = "LIVE_SCORING";
    private static final Set<String> VALID_TYPES = Set.of(TYPE_REGISTRATION, TYPE_LIVE_SCORING);

    private final JdbcTemplate jdbc;

    public PublicLinkSupport(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record PublicLinkDto(
            UUID id,
            UUID organizationId,
            UUID tournamentId,
            String linkType,
            String token,
            String sharePath,
            boolean active,
            Instant startsAt,
            Instant expiresAt,
            Instant closesAt,
            long accessCount,
            Instant revokedAt,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record UpdateLinkConfigRequest(
            Boolean active,
            Instant startsAt,
            Instant expiresAt,
            Instant closesAt
    ) {}

    public record ResolvedPublicLink(
            UUID linkId,
            UUID organizationId,
            UUID tournamentId,
            String linkType,
            String token,
            String tournamentSlug,
            boolean accessible,
            String blockCode,
            String blockMessage,
            Instant startsAt,
            Instant expiresAt,
            Instant closesAt
    ) {}

    @Transactional
    public PublicLinkDto ensureActiveLink(UUID orgId, UUID tournamentId, String rawType, UUID actorUserId) {
        String linkType = normalizeType(rawType);
        List<PublicLinkDto> existing = findNonRevoked(tournamentId, linkType);
        if (!existing.isEmpty()) {
            return existing.get(0);
        }
        return createFreshLink(orgId, tournamentId, linkType, null, null, null, actorUserId);
    }

    @Transactional
    public PublicLinkDto regenerateLink(
            UUID orgId, UUID tournamentId, String rawType, UpdateLinkConfigRequest config, UUID actorUserId
    ) {
        String linkType = normalizeType(rawType);
        List<PublicLinkDto> existing = findNonRevoked(tournamentId, linkType);
        Instant startsAt = config != null && config.startsAt() != null
                ? config.startsAt() : (!existing.isEmpty() ? existing.get(0).startsAt() : null);
        Instant expiresAt = config != null && config.expiresAt() != null
                ? config.expiresAt() : (!existing.isEmpty() ? existing.get(0).expiresAt() : null);
        Instant closesAt = config != null && config.closesAt() != null
                ? config.closesAt() : (!existing.isEmpty() ? existing.get(0).closesAt() : null);

        jdbc.update("""
                UPDATE public_access_links
                SET revoked_at = NOW(), is_active = FALSE, updated_at = NOW()
                WHERE tournament_id = ? AND link_type = ? AND revoked_at IS NULL
                """, tournamentId, linkType);

        return createFreshLink(orgId, tournamentId, linkType, startsAt, expiresAt, closesAt, actorUserId);
    }

    @Transactional
    public PublicLinkDto updateConfig(UUID orgId, UUID tournamentId, String rawType, UpdateLinkConfigRequest req) {
        String linkType = normalizeType(rawType);
        PublicLinkDto current = ensureActiveLink(orgId, tournamentId, linkType, null);
        if (req.startsAt() != null && req.expiresAt() != null && req.expiresAt().isBefore(req.startsAt())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Expiry date/time must be after start date/time.");
        }
        boolean nextActive = req.active() != null ? req.active() : current.active();
        jdbc.update("""
                UPDATE public_access_links
                SET is_active = ?,
                    starts_at = ?,
                    expires_at = ?,
                    closes_at = ?,
                    updated_at = NOW()
                WHERE id = ? AND organization_id = ?
                """,
                nextActive,
                req.startsAt() != null ? Timestamp.from(req.startsAt()) : null,
                req.expiresAt() != null ? Timestamp.from(req.expiresAt()) : null,
                req.closesAt() != null ? Timestamp.from(req.closesAt()) : null,
                current.id(),
                orgId
        );
        return findNonRevoked(tournamentId, linkType).get(0);
    }

    @Transactional
    public void revokeLink(UUID orgId, UUID tournamentId, String rawType) {
        String linkType = normalizeType(rawType);
        jdbc.update("""
                UPDATE public_access_links
                SET revoked_at = NOW(), is_active = FALSE, updated_at = NOW()
                WHERE tournament_id = ? AND organization_id = ? AND link_type = ? AND revoked_at IS NULL
                """, tournamentId, orgId, linkType);
    }

    @Transactional(readOnly = true)
    public List<PublicLinkDto> listForTournament(UUID orgId, UUID tournamentId) {
        return jdbc.query("""
                SELECT id, organization_id, tournament_id, link_type, token, is_active,
                       starts_at, expires_at, closes_at, access_count, revoked_at, created_at, updated_at
                FROM public_access_links
                WHERE organization_id = ? AND tournament_id = ? AND revoked_at IS NULL
                ORDER BY link_type ASC
                """, (rs, idx) -> mapRow(rs), orgId, tournamentId);
    }

    @Transactional
    public ResolvedPublicLink resolvePublicToken(String rawToken, String expectedType, boolean countHit) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Public link token is invalid.");
        }
        String linkType = normalizeType(expectedType);
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT l.id, l.organization_id, l.tournament_id, l.link_type, l.token, l.is_active,
                       l.starts_at, l.expires_at, l.closes_at, l.revoked_at,
                       t.slug AS tournament_slug, t.status AS tournament_status,
                       t.registration_opens_at, t.registration_closes_at
                FROM public_access_links l
                JOIN tournaments t ON t.id = l.tournament_id
                WHERE l.token = ? AND l.link_type = ?
                """, rawToken.trim(), linkType);

        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Public link is invalid or does not exist.");
        }

        Map<String, Object> r = rows.get(0);
        UUID linkId = (UUID) r.get("id");
        UUID orgId = (UUID) r.get("organization_id");
        UUID tid = (UUID) r.get("tournament_id");
        String slug = String.valueOf(r.get("tournament_slug"));
        String tStatus = String.valueOf(r.get("tournament_status"));

        Instant now = Instant.now();
        Instant startsAt = toInstant((Timestamp) r.get("starts_at"));
        Instant expiresAt = toInstant((Timestamp) r.get("expires_at"));
        Instant closesAt = toInstant((Timestamp) r.get("closes_at"));
        Instant revokedAt = toInstant((Timestamp) r.get("revoked_at"));
        boolean isActive = Boolean.TRUE.equals(r.get("is_active"));

        Instant effectiveOpen = startsAt != null ? startsAt : toInstant((Timestamp) r.get("registration_opens_at"));
        Instant effectiveClose = TYPE_REGISTRATION.equals(linkType)
                ? earliest(closesAt, expiresAt, toInstant((Timestamp) r.get("registration_closes_at")))
                : expiresAt;

        if (revokedAt != null) {
            return blocked(linkId, orgId, tid, linkType, rawToken.trim(), slug, startsAt, expiresAt, closesAt,
                    "REVOKED", "This public link has been revoked by the tournament organizer.");
        }
        if (!isActive) {
            return blocked(linkId, orgId, tid, linkType, rawToken.trim(), slug, startsAt, expiresAt, closesAt,
                    "INACTIVE", "This public link is currently deactivated by the tournament organizer.");
        }
        if (startsAt != null && startsAt.isAfter(now)) {
            return blocked(linkId, orgId, tid, linkType, rawToken.trim(), slug, startsAt, expiresAt, closesAt,
                    "NOT_YET_ACTIVE", "This link is not active yet. Please check back at the scheduled opening time.");
        }
        if (expiresAt != null && expiresAt.isBefore(now)) {
            return blocked(linkId, orgId, tid, linkType, rawToken.trim(), slug, startsAt, expiresAt, closesAt,
                    "EXPIRED", "This public link has expired and is no longer accepting access.");
        }
        if ("DRAFT".equals(tStatus) || "CANCELLED".equals(tStatus) || "ARCHIVED".equals(tStatus)) {
            return blocked(linkId, orgId, tid, linkType, rawToken.trim(), slug, startsAt, expiresAt, closesAt,
                    "UNAVAILABLE", "This tournament is currently not available publicly.");
        }

        if (TYPE_REGISTRATION.equals(linkType)) {
            if (!"REGISTRATION_OPEN".equals(tStatus)) {
                String msg = "PUBLISHED".equals(tStatus)
                        ? "Player registration has not opened yet for this tournament."
                        : "Player registration is closed for this tournament.";
                return blocked(linkId, orgId, tid, linkType, rawToken.trim(), slug, startsAt, expiresAt, closesAt,
                        "REGISTRATION_CLOSED", msg);
            }
            if (effectiveOpen != null && effectiveOpen.isAfter(now)) {
                return blocked(linkId, orgId, tid, linkType, rawToken.trim(), slug, startsAt, expiresAt, closesAt,
                        "NOT_YET_ACTIVE", "Registration opens at " + effectiveOpen + ".");
            }
            if (effectiveClose != null && effectiveClose.isBefore(now)) {
                return blocked(linkId, orgId, tid, linkType, rawToken.trim(), slug, startsAt, expiresAt, closesAt,
                        "EXPIRED", "Registration closed on " + effectiveClose + ".");
            }
        }

        if (countHit) {
            jdbc.update("UPDATE public_access_links SET access_count = access_count + 1 WHERE id = ?", linkId);
        }

        return new ResolvedPublicLink(linkId, orgId, tid, linkType, rawToken.trim(), slug,
                true, null, null, startsAt, expiresAt, closesAt);
    }

    private PublicLinkDto createFreshLink(
            UUID orgId, UUID tournamentId, String linkType,
            Instant startsAt, Instant expiresAt, Instant closesAt, UUID actorUserId
    ) {
        UUID id = UUID.randomUUID();
        String prefix = TYPE_REGISTRATION.equals(linkType) ? "reg_" : "live_";
        String token = prefix + TokenHashUtil.generateOpaqueToken(24);
        jdbc.update("""
                INSERT INTO public_access_links
                    (id, organization_id, tournament_id, link_type, token, is_active, starts_at, expires_at, closes_at, created_by_user_id)
                VALUES (?, ?, ?, ?, ?, TRUE, ?, ?, ?, ?)
                """,
                id, orgId, tournamentId, linkType, token,
                startsAt != null ? Timestamp.from(startsAt) : null,
                expiresAt != null ? Timestamp.from(expiresAt) : null,
                closesAt != null ? Timestamp.from(closesAt) : null,
                actorUserId
        );
        return findNonRevoked(tournamentId, linkType).get(0);
    }

    private List<PublicLinkDto> findNonRevoked(UUID tournamentId, String linkType) {
        return jdbc.query("""
                SELECT id, organization_id, tournament_id, link_type, token, is_active,
                       starts_at, expires_at, closes_at, access_count, revoked_at, created_at, updated_at
                FROM public_access_links
                WHERE tournament_id = ? AND link_type = ? AND revoked_at IS NULL
                ORDER BY created_at DESC
                """, (rs, idx) -> mapRow(rs), tournamentId, linkType);
    }

    private PublicLinkDto mapRow(java.sql.ResultSet rs) throws java.sql.SQLException {
        String type = rs.getString("link_type");
        String token = rs.getString("token");
        String sharePath = TYPE_REGISTRATION.equals(type) ? ("/p/register/" + token) : ("/p/live/" + token);
        return new PublicLinkDto(
                rs.getObject("id", UUID.class),
                rs.getObject("organization_id", UUID.class),
                rs.getObject("tournament_id", UUID.class),
                type,
                token,
                sharePath,
                rs.getBoolean("is_active"),
                toInstant(rs.getTimestamp("starts_at")),
                toInstant(rs.getTimestamp("expires_at")),
                toInstant(rs.getTimestamp("closes_at")),
                rs.getLong("access_count"),
                toInstant(rs.getTimestamp("revoked_at")),
                toInstant(rs.getTimestamp("created_at")),
                toInstant(rs.getTimestamp("updated_at"))
        );
    }

    private ResolvedPublicLink blocked(
            UUID linkId, UUID orgId, UUID tid, String linkType, String token, String slug,
            Instant startsAt, Instant expiresAt, Instant closesAt, String code, String msg
    ) {
        return new ResolvedPublicLink(linkId, orgId, tid, linkType, token, slug,
                false, code, msg, startsAt, expiresAt, closesAt);
    }

    private String normalizeType(String raw) {
        String norm = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
        if (!VALID_TYPES.contains(norm)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "linkType must be REGISTRATION or LIVE_SCORING.");
        }
        return norm;
    }

    private static Instant toInstant(Timestamp ts) {
        return ts == null ? null : ts.toInstant();
    }

    private static Instant earliest(Instant... instants) {
        Instant min = null;
        for (Instant i : instants) {
            if (i != null && (min == null || i.isBefore(min))) {
                min = i;
            }
        }
        return min;
    }
}
