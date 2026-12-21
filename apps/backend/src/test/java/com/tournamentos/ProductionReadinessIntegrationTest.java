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
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
class ProductionReadinessIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void verifiesOpenApiSecurityHeadersCrossTenantPenetrationAndPostgresQueryPlans() throws Exception {
        var orgA = registerOrg("sec-a@prod-check.test", "Security Alpha Org");
        var orgB = registerOrg("sec-b@prod-check.test", "Security Beta Org");

        // 1. OpenAPI schema validation & security headers check
        MvcResult apiDocsRes = mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "SAMEORIGIN"))
                .andExpect(header().exists("Content-Security-Policy"))
                .andExpect(header().string("Permissions-Policy", "camera=(), microphone=(), geolocation=()"))
                .andReturn();
        JsonNode openApi = objectMapper.readTree(apiDocsRes.getResponse().getContentAsString());
        assertThat(openApi.get("openapi").asText()).startsWith("3.");
        assertThat(openApi.get("paths").has("/api/v1/admin/overview")).isTrue();
        assertThat(openApi.get("paths").has("/api/v1/public/tournaments/{slug}")).isTrue();

        // 2. Prometheus & Metrics require authentication (never public telemetry leakage)
        mockMvc.perform(get("/actuator/prometheus")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/actuator/metrics")).andExpect(status().isUnauthorized());

        // 3. Cross-tenant isolation penetration matrix (Org B -> Org A resources -> strict 403)
        MvcResult tRes = mockMvc.perform(post("/api/v1/organizations/" + orgA.orgId() + "/tournaments")
                        .cookie(orgA.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Alpha Championship",
                                  "startDate": "2026-12-10",
                                  "endDate": "2026-12-12",
                                  "registrationOpenAt": "2026-12-01T00:00:00Z",
                                  "registrationCloseAt": "2026-12-09T23:59:00Z",
                                  "venueName": "Alpha Arena",
                                  "city": "Pune",
                                  "visibility": "PUBLIC"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        String tournamentId = objectMapper.readTree(tRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/tournaments").cookie(orgB.cookie()))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/tournaments/" + tournamentId + "/analytics").cookie(orgB.cookie()))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/players").cookie(orgB.cookie()))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/payments").cookie(orgB.cookie()))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/reports").cookie(orgB.cookie()))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/overview").cookie(orgB.cookie()))
                .andExpect(status().isForbidden());

        // 4. Draft/private tournament never exposed on public portal before PUBLISH
        mockMvc.perform(get("/api/v1/public/tournaments/alpha-championship"))
                .andExpect(status().isNotFound());

        // 5. Real PostgreSQL 17 EXPLAIN ANALYZE on hot query paths
        jdbc.execute("ANALYZE");
        assertExplainUnderMs("SELECT * FROM tournaments WHERE organization_id = ?::uuid AND status = 'DRAFT' ORDER BY start_date DESC LIMIT 20", orgA.orgId(), 50.0);
        assertExplainUnderMs("SELECT * FROM registrations WHERE tournament_id = ?::uuid ORDER BY created_at DESC LIMIT 50", tournamentId, 50.0);
        assertExplainUnderMs("SELECT * FROM audit_logs WHERE organization_id = ?::uuid ORDER BY created_at DESC LIMIT 50", orgA.orgId(), 50.0);
    }

    private void assertExplainUnderMs(String sql, String uuidParam, double maxMs) {
        List<String> planLines = jdbc.queryForList(
                "EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT) " + sql,
                String.class,
                uuidParam
        );
        String joined = String.join("\n", planLines);
        Matcher m = Pattern.compile("Execution Time: ([0-9]+\\.?[0-9]*) ms").matcher(joined);
        assertThat(m.find()).isTrue();
        double execMs = Double.parseDouble(m.group(1));
        assertThat(execMs).isLessThan(maxMs);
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
