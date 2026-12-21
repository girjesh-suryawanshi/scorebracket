package com.tournamentos;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockCookie;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
class PlatformAdminIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void enforcesStrictPlatformAdminRoleIsolatesRoutesPreservesActiveSubscriberContractsAndLogsAudits() throws Exception {
        var orgA = registerOrg("owner-a@admin-test.local", "Apex Badminton Org A");
        var orgB = registerOrg("owner-b@admin-test.local", "Beacon Badminton Org B");
        MockCookie superAdminCookie = createAndLoginPlatformAdmin("root-admin@admin-test.local");

        // 1. Security verification: unauthenticated -> 401; ORG_OWNER -> 403 across EVERY /api/v1/admin/** route!
        mockMvc.perform(get("/api/v1/admin/overview")).andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/admin/overview").cookie(orgA.cookie())).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/organizations").cookie(orgA.cookie())).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/organizations/" + orgA.orgId()).cookie(orgA.cookie())).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/admin/organizations/" + orgA.orgId() + "/suspend")
                        .cookie(orgA.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Not allowed\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/admin/organizations/" + orgA.orgId() + "/reactivate")
                        .cookie(orgA.cookie()).with(csrf()))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/plans").cookie(orgA.cookie())).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/transactions").cookie(orgA.cookie())).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/audit").cookie(orgA.cookie())).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/health").cookie(orgA.cookie())).andExpect(status().isForbidden());

        // 2. Plan-edit non-corruption test: Org A subscribes to DEV_PRO (v1: 299900 minor, active_tournaments = 10)
        mockMvc.perform(post("/api/v1/organizations/" + orgA.orgId() + "/subscription/change-plan")
                        .cookie(orgA.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"planCode\":\"DEV_PRO\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.plan.priceMinor").value(299900));

        MvcResult plansRes = mockMvc.perform(get("/api/v1/admin/plans").cookie(superAdminCookie))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode plansJson = objectMapper.readTree(plansRes.getResponse().getContentAsString());
        String devProPlanId = null;
        for (JsonNode p : plansJson) {
            if ("DEV_PRO".equals(p.get("code").asText()) && p.get("active").asBoolean()) {
                devProPlanId = p.get("id").asText();
            }
        }
        assertThat(devProPlanId).isNotBlank();

        // Admin publishes updated pricing (499900) and higher entitlement quota (25 active tournaments)
        String updatePlanBody = """
                {
                  "name": "Professional V2",
                  "description": "Updated v2 tier with higher tournament cap",
                  "billingCycle": "MONTHLY",
                  "priceMinor": 499900,
                  "trialDays": 14,
                  "graceDays": 7,
                  "publicPlan": true,
                  "entitlements": [
                    {"key": "active_tournaments", "limitValue": 25, "enabled": true},
                    {"key": "total_players", "limitValue": 2500, "enabled": true},
                    {"key": "auto_scheduling", "limitValue": null, "enabled": true}
                  ]
                }
                """;
        mockMvc.perform(put("/api/v1/admin/plans/" + devProPlanId)
                        .cookie(superAdminCookie).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(updatePlanBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.priceMinor").value(499900))
                .andExpect(jsonPath("$.planVersion").value(2));

        // Org A's active subscription MUST still reflect original contracted 299900 price and limit=10!
        MvcResult orgASubRes = mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/subscription")
                        .cookie(orgA.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.plan.priceMinor").value(299900))
                .andReturn();
        JsonNode orgASub = objectMapper.readTree(orgASubRes.getResponse().getContentAsString());
        long orgATournamentLimit = -1;
        for (JsonNode ent : orgASub.get("plan").get("entitlements")) {
            if ("active_tournaments".equals(ent.get("key").asText())) {
                orgATournamentLimit = ent.get("limitValue").asLong();
            }
        }
        assertThat(orgATournamentLimit).isEqualTo(10L);

        // New subscriber Org B receives the new v2 version (499900)
        mockMvc.perform(post("/api/v1/organizations/" + orgB.orgId() + "/subscription/change-plan")
                        .cookie(orgB.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"planCode\":\"DEV_PRO\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.plan.priceMinor").value(499900));

        // 3. Support access, org suspension (requires documented reason), reactivation & audit trail
        mockMvc.perform(get("/api/v1/admin/organizations/" + orgA.orgId()).cookie(superAdminCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.name").value("Apex Badminton Org A"))
                .andExpect(jsonPath("$.subscription.contractedPriceMinor").value(299900));

        mockMvc.perform(post("/api/v1/admin/organizations/" + orgA.orgId() + "/suspend")
                        .cookie(superAdminCookie).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/admin/organizations/" + orgA.orgId() + "/suspend")
                        .cookie(superAdminCookie).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Compliance review pending payment dispute\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUSPENDED"))
                .andExpect(jsonPath("$.suspendedReason").value("Compliance review pending payment dispute"));

        mockMvc.perform(post("/api/v1/admin/organizations/" + orgA.orgId() + "/reactivate")
                        .cookie(superAdminCookie).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"));

        // 4. Platform overview, transactions, health, and audit log assertions
        mockMvc.perform(get("/api/v1/admin/overview").cookie(superAdminCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalOrganizations").value(org.hamcrest.Matchers.greaterThanOrEqualTo(2)));

        mockMvc.perform(get("/api/v1/admin/transactions").cookie(superAdminCookie)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/admin/health").cookie(superAdminCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.databaseStatus").value("UP"));

        MvcResult auditRes = mockMvc.perform(get("/api/v1/admin/audit").cookie(superAdminCookie))
                .andExpect(status().isOk())
                .andReturn();
        String auditBody = auditRes.getResponse().getContentAsString();
        assertThat(auditBody).contains("PLATFORM_SUPPORT_ACCESS");
        assertThat(auditBody).contains("PLATFORM_ORG_SUSPENDED");
        assertThat(auditBody).contains("PLATFORM_ORG_REACTIVATED");
        assertThat(auditBody).contains("PLATFORM_PLAN_VERSION_PUBLISHED");
    }

    private MockCookie createAndLoginPlatformAdmin(String email) throws Exception {
        UUID adminId = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO users (id, email, password_hash, full_name, phone, email_verified_at, is_platform_admin, status, created_at, updated_at)
                VALUES (?, ?, ?, 'Root Platform Admin', '+91-9999900001', NOW(), TRUE, 'ACTIVE', NOW(), NOW())
                """, adminId, email, passwordEncoder.encode("StrongPass#2026"));

        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"StrongPass#2026\",\"rememberMe\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.platformAdmin").value(true))
                .andReturn();
        MockCookie session = (MockCookie) res.getResponse().getCookie("TOS_SESSION");
        assertThat(session).isNotNull();
        return session;
    }

    private record OrgActor(String orgId, MockCookie cookie) {}

    private OrgActor registerOrg(String email, String orgName) throws Exception {
        String body = """
                {
                  "organizationName": "%s",
                  "administratorName": "Owner",
                  "email": "%s",
                  "password": "StrongPassword#123",
                  "country": "India",
                  "phone": "+91-9811111111",
                  "acceptTerms": true
                }
                """.formatted(orgName, email);
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register-organization")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        MockCookie session = (MockCookie) res.getResponse().getCookie("TOS_SESSION");
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString());
        return new OrgActor(json.get("activeOrganization").get("id").asText(), session);
    }
}
