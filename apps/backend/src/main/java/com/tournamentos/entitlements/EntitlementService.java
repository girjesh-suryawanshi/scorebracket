package com.tournamentos.entitlements;

import com.tournamentos.subscriptions.SubscriptionService;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public class EntitlementService {

    private final SubscriptionService subscriptionService;

    EntitlementService(SubscriptionService subscriptionService) {
        this.subscriptionService = subscriptionService;
    }

    public void checkAndConsume(UUID orgId, String metricKey, long delta) {
        subscriptionService.verifyAndConsumeQuota(orgId, metricKey, delta);
    }

    public void checkAndConsumeIfSubscribed(UUID orgId, String metricKey, long delta) {
        subscriptionService.verifyAndConsumeQuotaIfSubscribed(orgId, metricKey, delta);
    }

    public boolean isFeatureEnabled(UUID orgId, String entitlementKey) {
        return subscriptionService.isFeatureEnabled(orgId, entitlementKey);
    }
}
