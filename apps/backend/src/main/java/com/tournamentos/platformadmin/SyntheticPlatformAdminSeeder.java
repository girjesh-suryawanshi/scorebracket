package com.tournamentos.platformadmin;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

/**
 * Seeds a synthetic Platform Super Admin ONLY in dev profile when tournamentos.seed.enabled=true.
 * Never active in production or test profiles.
 */
@Component
@Profile("dev")
@ConditionalOnProperty(name = "tournamentos.seed.enabled", havingValue = "true")
class SyntheticPlatformAdminSeeder implements ApplicationRunner {

    static final String DEV_ADMIN_EMAIL = "superadmin@tournamentos.local";
    private static final String DEV_ADMIN_PASS = "DevSuperAdmin#2026!";

    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwordEncoder;

    SyntheticPlatformAdminSeeder(JdbcTemplate jdbc, PasswordEncoder passwordEncoder) {
        this.jdbc = jdbc;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Long count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM users WHERE LOWER(email) = ?",
                Long.class,
                DEV_ADMIN_EMAIL
        );
        if (count == null || count == 0) {
            jdbc.update("""
                    INSERT INTO users (id, email, password_hash, full_name, phone, email_verified_at, is_platform_admin, status, created_at, updated_at)
                    VALUES (?, ?, ?, 'Synthetic Platform Admin', '+91-9000000000', NOW(), TRUE, 'ACTIVE', NOW(), NOW())
                    """, UUID.randomUUID(), DEV_ADMIN_EMAIL, passwordEncoder.encode(DEV_ADMIN_PASS));
        }

        Long couponCnt = jdbc.queryForObject("SELECT COUNT(*) FROM marketing_coupons", Long.class);
        if (couponCnt == null || couponCnt == 0) {
            jdbc.update("""
                    INSERT INTO marketing_coupons (id, code, title, description, scope, discount_type, discount_value, max_redemptions, is_active)
                    VALUES (?, 'EXPLORE100', 'New Platform Launch Offer — 100% Free Exploration',
                            'Allows organizations and clubs to explore Pro features free via marketing promo code.',
                            'ALL', 'FREE_100', 100, 500, TRUE)
                    """, UUID.randomUUID());
        }
    }
}
