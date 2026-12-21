package com.tournamentos.shared;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/**
 * Shared atomic validator and redeemer for platform marketing coupon codes across
 * SaaS subscriptions and tournament entry fees.
 */
@Component
public class MarketingCouponHelper {

    private final JdbcTemplate jdbc;

    public MarketingCouponHelper(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record CouponEvaluationDto(
            UUID couponId,
            String code,
            String title,
            String scope,
            String discountType,
            long discountValue,
            long originalAmountMinor,
            long discountMinor,
            long finalAmountMinor
    ) {}

    public CouponEvaluationDto previewCoupon(String rawCode, String domain, long originalAmountMinor) {
        Map<String, Object> row = loadCoupon(rawCode, false);
        return evaluateRow(row, domain, originalAmountMinor);
    }

    public CouponEvaluationDto redeemCoupon(
            String rawCode,
            String domain,
            UUID organizationId,
            UUID actorUserId,
            UUID referenceId,
            long originalAmountMinor
    ) {
        Map<String, Object> row = loadCoupon(rawCode, true);
        CouponEvaluationDto eval = evaluateRow(row, domain, originalAmountMinor);

        jdbc.update("UPDATE marketing_coupons SET used_count = used_count + 1 WHERE id = ?", eval.couponId());
        jdbc.update("""
                INSERT INTO coupon_redemptions
                    (id, coupon_id, organization_id, user_id, domain, reference_id,
                     original_amount_minor, discount_amount_minor, final_amount_minor, redeemed_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
                """,
                UUID.randomUUID(), eval.couponId(), organizationId, actorUserId, domain, referenceId,
                eval.originalAmountMinor(), eval.discountMinor(), eval.finalAmountMinor()
        );
        return eval;
    }

    private Map<String, Object> loadCoupon(String rawCode, boolean forUpdate) {
        if (rawCode == null || rawCode.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Coupon code is required.");
        }
        String normalized = rawCode.trim().toUpperCase(Locale.ROOT);
        String sql = """
                SELECT id, code, title, scope, discount_type, discount_value, max_redemptions, used_count,
                       valid_from, expires_at, is_active
                FROM marketing_coupons
                WHERE UPPER(code) = ?
                """ + (forUpdate ? " FOR UPDATE" : "");
        try {
            return jdbc.queryForMap(sql, normalized);
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Invalid or unknown marketing coupon code.");
        }
    }

    private CouponEvaluationDto evaluateRow(Map<String, Object> row, String domain, long originalAmountMinor) {
        boolean active = Boolean.TRUE.equals(row.get("is_active"));
        if (!active) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This coupon code is currently paused or inactive.");
        }
        Instant now = Instant.now();
        Timestamp validFromTs = (Timestamp) row.get("valid_from");
        if (validFromTs != null && validFromTs.toInstant().isAfter(now)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This promotional coupon is not active yet.");
        }
        Timestamp expiresTs = (Timestamp) row.get("expires_at");
        if (expiresTs != null && expiresTs.toInstant().isBefore(now)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This coupon code has expired.");
        }
        Number maxObj = (Number) row.get("max_redemptions");
        int used = ((Number) row.get("used_count")).intValue();
        if (maxObj != null && used >= maxObj.intValue()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This coupon code has reached its redemption limit.");
        }

        String scope = String.valueOf(row.get("scope"));
        if (!"ALL".equalsIgnoreCase(scope) && !scope.equalsIgnoreCase(domain)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Coupon applies only to " + scope + " offers.");
        }

        String discountType = String.valueOf(row.get("discount_type"));
        long discountValue = ((Number) row.get("discount_value")).longValue();
        long safeOriginal = Math.max(0L, originalAmountMinor);
        long discountMinor;

        if ("FREE_100".equalsIgnoreCase(discountType)) {
            discountMinor = safeOriginal;
        } else if ("PERCENT".equalsIgnoreCase(discountType)) {
            long pct = Math.min(100L, Math.max(0L, discountValue));
            discountMinor = (safeOriginal * pct) / 100L;
        } else {
            discountMinor = Math.min(safeOriginal, Math.max(0L, discountValue));
        }

        long finalAmount = Math.max(0L, safeOriginal - discountMinor);
        return new CouponEvaluationDto(
                (UUID) row.get("id"),
                String.valueOf(row.get("code")),
                String.valueOf(row.get("title")),
                scope,
                discountType,
                discountValue,
                safeOriginal,
                discountMinor,
                finalAmount
        );
    }
}
