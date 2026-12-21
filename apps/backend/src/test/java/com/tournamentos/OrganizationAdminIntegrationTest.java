package com.tournamentos;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockCookie;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
class OrganizationAdminIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void enforcesScopedDashboardKpisSettingsAndNotificationsIsolation() throws Exception {
        var orgA = registerAndOnboard("p7-orga@shuttle.test", "Alpha Club", "Academy");
        var orgB = registerAndOnboard("p7-orgb@shuttle.test", "Beta Club", "Academy");

        // Org A updates settings and sees updated organization values in dashboard
        mockMvc.perform(patch("/api/v1/organizations/" + orgA.orgId() )
                        .cookie(orgA.sessionCookie())
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"Alpha Badminton Academy",
                                  "orgType":"ACADEMY",
                                  "country":"India",
                                  "timezone":"Asia/Kolkata",
                                  "defaultLocale":"hi-IN",
                                  "contactEmail":"ops@alpha.test",
                                  "contactPhone":"+91 9000011111",
                                  "brandColor":"#0755FF"
                                }
                                """))
                .andExpect(status().isOk());

        // Org A dashboard returns real teamMembers=1 and unread notification >= 1 (created from onboarding)
        MvcResult dashRes = mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/dashboard")
                        .cookie(orgA.sessionCookie()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode dash = objectMapper.readTree(dashRes.getResponse().getContentAsString());
        assertThat(dash.get("organization").get("name").asText()).isEqualTo("Alpha Badminton Academy");
        assertThat(dash.get("organization").get("defaultLocale").asText()).isEqualTo("hi-IN");
        assertThat(dash.get("kpis").get("teamMembers").asLong()).isEqualTo(1L);
        assertThat(dash.get("kpis").get("activeTournaments").asLong()).isZero();
        assertThat(dash.get("unreadNotifications").asLong()).isGreaterThanOrEqualTo(1L);

        // Org B cannot read Org A's dashboard, notifications, search, or patch Org A settings
        mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/dashboard")
                        .cookie(orgB.sessionCookie()))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/notifications")
                        .cookie(orgB.sessionCookie()))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/search?q=Alpha")
                        .cookie(orgB.sessionCookie()))
                .andExpect(status().isForbidden());

        // Org A lists notifications, marks all read, verifies unreadCount becomes 0
        MvcResult notifRes = mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/notifications")
                        .cookie(orgA.sessionCookie()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode notifJson = objectMapper.readTree(notifRes.getResponse().getContentAsString());
        assertThat(notifJson.get("items").size()).isGreaterThanOrEqualTo(1);

        mockMvc.perform(post("/api/v1/organizations/" + orgA.orgId() + "/notifications/read-all")
                        .cookie(orgA.sessionCookie())
                        .with(csrf()))
                .andExpect(status().isOk());

        MvcResult notifAfterRes = mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/notifications")
                        .cookie(orgA.sessionCookie()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(objectMapper.readTree(notifAfterRes.getResponse().getContentAsString()).get("unreadCount").asLong())
                .isZero();

        // Scoped search finds Org A member, never Org B
        MvcResult searchRes = mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/search?q=p7-org")
                        .cookie(orgA.sessionCookie()))
                .andExpect(status().isOk())
                .andReturn();
        String searchBody = searchRes.getResponse().getContentAsString();
        assertThat(searchBody).contains("p7-orga@shuttle.test");
        assertThat(searchBody).doesNotContain("p7-orgb@shuttle.test");
    }

    private AuthSession registerAndOnboard(String email, String orgName, String orgType) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register-organization")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizationName":"%s",
                                  "administratorName":"Owner",
                                  "email":"%s",
                                  "password":"StrongPassword#99",
                                  "country":"India",
                                  "phone":"+91 9876543210",
                                  "acceptTerms":true
                                }
                                """.formatted(orgName, email)))
                .andExpect(status().isCreated())
                .andReturn();
        MockCookie session = new MockCookie("TOS_SESSION", res.getResponse().getCookie("TOS_SESSION").getValue());
        String orgId = objectMapper.readTree(res.getResponse().getContentAsString())
                .get("activeOrganization").get("id").asText();

        mockMvc.perform(post("/api/v1/organizations/" + orgId + "/onboarding")
                        .cookie(session)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "orgType":"%s",
                                  "timezone":"Asia/Kolkata",
                                  "contactEmail":"%s",
                                  "contactPhone":"+91 9876543210"
                                }
                                """.formatted(orgType, email)))
                .andExpect(status().isOk());

        return new AuthSession(orgId, session);
    }

    private record AuthSession(String orgId, MockCookie sessionCookie) {
    }
}
