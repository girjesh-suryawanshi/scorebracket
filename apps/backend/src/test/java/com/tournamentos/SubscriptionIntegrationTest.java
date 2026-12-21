package com.tournamentos;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tournamentos.entitlements.EntitlementService;
import com.tournamentos.subscriptions.SubscriptionService;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.web.server.ResponseStatusException;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
class SubscriptionIntegrationTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private EntitlementService entitlementService;

    @Autowired
    private SubscriptionService subscriptionService;

    @Test
    void enforcesDatabaseDrivenPlansQuotasAndExpiryLifecycle() throws Exception {
        // Public plan catalog works
        mockMvc.perform(get("/api/v1/subscriptions/plans"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)));

        // Register organization
        MvcResult reg = mockMvc.perform(post("/api/v1/auth/register-organization")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizationName": "Sub Test Club",
                                  "administratorName": "Plan Owner",
                                  "email": "plans@sub.test",
                                  "password": "Plans#123",
                                  "country": "India",
                                  "phone": "+91 9333333333",
                                  "acceptTerms": true
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Cookie cookie = reg.getResponse().getCookie("TOS_SESSION");
        UUID orgId = UUID.fromString(objectMapper.readTree(reg.getResponse().getContentAsString())
                .get("activeOrganization").get("id").asText());

        // Starter plan has no trial -> rejected
        mockMvc.perform(post("/api/v1/organizations/" + orgId + "/subscription/activate-trial")
                        .cookie(cookie).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"planCode\":\"DEV_STARTER\"}"))
                .andExpect(status().isBadRequest());

        // Select DEV_STARTER (limit 2 active_tournaments)
        mockMvc.perform(post("/api/v1/organizations/" + orgId + "/subscription/change-plan")
                        .cookie(cookie).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"planCode\":\"DEV_STARTER\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("ACTIVE")));

        // Enforce quota: 2 allowed, 3rd rejected
        entitlementService.checkAndConsume(orgId, "active_tournaments", 1);
        entitlementService.checkAndConsume(orgId, "active_tournaments", 1);
        assertThatThrownBy(() -> entitlementService.checkAndConsume(orgId, "active_tournaments", 1))
                .isInstanceOf(ResponseStatusException.class);
        assertThat(entitlementService.isFeatureEnabled(orgId, "auto_scheduling")).isFalse();

        // Upgrade to DEV_PRO (creates invoice and increases quota)
        mockMvc.perform(post("/api/v1/organizations/" + orgId + "/subscription/change-plan")
                        .cookie(cookie).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"planCode\":\"DEV_PRO\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.plan.code", is("DEV_PRO")));

        assertThat(entitlementService.isFeatureEnabled(orgId, "auto_scheduling")).isTrue();
        mockMvc.perform(get("/api/v1/organizations/" + orgId + "/subscription/invoices").cookie(cookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));

        // Expiration lifecycle -> GRACE -> EXPIRED blocks quota consumption
        subscriptionService.processExpirations(Instant.now().plus(32, ChronoUnit.DAYS));
        assertThat(subscriptionService.getOrganizationSubscription(orgId).status()).isEqualTo("GRACE");

        subscriptionService.processExpirations(Instant.now().plus(45, ChronoUnit.DAYS));
        assertThat(subscriptionService.getOrganizationSubscription(orgId).status()).isEqualTo("EXPIRED");
        assertThatThrownBy(() -> entitlementService.checkAndConsume(orgId, "active_tournaments", 1))
                .isInstanceOf(ResponseStatusException.class);
    }
}
