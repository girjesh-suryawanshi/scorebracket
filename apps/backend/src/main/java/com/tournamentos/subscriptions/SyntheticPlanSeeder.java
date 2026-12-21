package com.tournamentos.subscriptions;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

/**
 * Synthetic dev/test plan catalog seeder. Never active in production profile.
 */
@Component
@Profile({"dev", "test"})
class SyntheticPlanSeeder implements ApplicationRunner {

    private final SubscriptionPlanRepository planRepo;
    private final PlanEntitlementRepository entitlementRepo;

    SyntheticPlanSeeder(SubscriptionPlanRepository planRepo, PlanEntitlementRepository entitlementRepo) {
        this.planRepo = planRepo;
        this.entitlementRepo = entitlementRepo;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (planRepo.count() > 0) {
            return;
        }
        Instant now = Instant.now();

        UUID starterId = UUID.randomUUID();
        planRepo.save(new SubscriptionPlanEntity(
                starterId, "DEV_STARTER", "Starter (Dev Synthetic)",
                "Synthetic dev/test starter tier for single-tournament testing.",
                "MONTHLY", 0L, "INR", 0, 7, true, true, 1, now
        ));
        entitlementRepo.save(new PlanEntitlementEntity(UUID.randomUUID(), starterId, "active_tournaments", 2L, true));
        entitlementRepo.save(new PlanEntitlementEntity(UUID.randomUUID(), starterId, "total_players", 200L, true));
        entitlementRepo.save(new PlanEntitlementEntity(UUID.randomUUID(), starterId, "auto_scheduling", null, false));

        UUID proId = UUID.randomUUID();
        planRepo.save(new SubscriptionPlanEntity(
                proId, "DEV_PRO", "Professional (Dev Synthetic)",
                "Synthetic dev/test pro tier with higher quotas and scheduling.",
                "MONTHLY", 299900L, "INR", 14, 7, true, true, 2, now
        ));
        entitlementRepo.save(new PlanEntitlementEntity(UUID.randomUUID(), proId, "active_tournaments", 10L, true));
        entitlementRepo.save(new PlanEntitlementEntity(UUID.randomUUID(), proId, "total_players", 1000L, true));
        entitlementRepo.save(new PlanEntitlementEntity(UUID.randomUUID(), proId, "auto_scheduling", null, true));
    }
}
