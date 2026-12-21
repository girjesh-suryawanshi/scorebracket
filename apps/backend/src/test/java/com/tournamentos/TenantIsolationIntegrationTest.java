package com.tournamentos;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
class TenantIsolationIntegrationTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @Test
    void enforcesCrossTenantApiFileRlsAndInvitationLifecycle() throws Exception {
        // Register Org A (Owner A)
        MvcResult regA = mockMvc.perform(post("/api/v1/auth/register-organization")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizationName": "Alpha Badminton Club",
                                  "administratorName": "Alpha Owner",
                                  "email": "alpha@tenant.test",
                                  "password": "Alpha#123",
                                  "country": "India",
                                  "phone": "+91 9111111111",
                                  "acceptTerms": true
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Cookie cookieA = regA.getResponse().getCookie("TOS_SESSION");
        String orgA = objectMapper.readTree(regA.getResponse().getContentAsString()).get("activeOrganization").get("id").asText();

        // Upload logo to Org A
        byte[] validPng = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};
        mockMvc.perform(multipart("/api/v1/organizations/" + orgA + "/logo")
                        .file(new MockMultipartFile("file", "logo.png", "image/png", validPng))
                        .cookie(cookieA)
                        .with(csrf()))
                .andExpect(status().isOk());

        // Register Org B (Owner B)
        MvcResult regB = mockMvc.perform(post("/api/v1/auth/register-organization")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizationName": "Beta Shuttle Academy",
                                  "administratorName": "Beta Owner",
                                  "email": "beta@tenant.test",
                                  "password": "Beta#123",
                                  "country": "India",
                                  "phone": "+91 9222222222",
                                  "acceptTerms": true
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Cookie cookieB = regB.getResponse().getCookie("TOS_SESSION");
        String orgB = objectMapper.readTree(regB.getResponse().getContentAsString()).get("activeOrganization").get("id").asText();

        // Cross-tenant API & file isolation: Owner B denied on Org A
        mockMvc.perform(get("/api/v1/organizations/" + orgA).cookie(cookieB))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/organizations/" + orgA + "/logo").cookie(cookieB))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/organizations/" + orgA + "/members").cookie(cookieB))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/organizations/switch")
                        .cookie(cookieB)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"organizationId\":\"" + orgA + "\"}"))
                .andExpect(status().isForbidden());

        // Owner A invites Owner B as UMPIRE into Org A
        MvcResult inviteRes = mockMvc.perform(post("/api/v1/organizations/" + orgA + "/invitations")
                        .cookie(cookieA)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"beta@tenant.test\",\"roleCode\":\"UMPIRE\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String inviteToken = objectMapper.readTree(inviteRes.getResponse().getContentAsString()).get("devToken").asText();

        // Verify PostgreSQL RLS isolation using non-superuser role tournamentos_tenant_reader
        Integer visibleToOrgA = transactionTemplate.execute(status -> {
            jdbcTemplate.execute("SET LOCAL ROLE tournamentos_tenant_reader");
            jdbcTemplate.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class, orgA);
            return jdbcTemplate.queryForObject("SELECT COUNT(*) FROM invitations", Integer.class);
        });
        Integer visibleToOrgB = transactionTemplate.execute(status -> {
            jdbcTemplate.execute("SET LOCAL ROLE tournamentos_tenant_reader");
            jdbcTemplate.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class, orgB);
            return jdbcTemplate.queryForObject("SELECT COUNT(*) FROM invitations", Integer.class);
        });
        assertThat(visibleToOrgA).isEqualTo(1);
        assertThat(visibleToOrgB).isZero();

        // Owner A cannot accept Owner B's invitation (email mismatch)
        mockMvc.perform(post("/api/v1/invitations/" + inviteToken + "/accept")
                        .cookie(cookieA)
                        .with(csrf()))
                .andExpect(status().isForbidden());

        // Owner B accepts invitation & switches to Org A
        mockMvc.perform(post("/api/v1/invitations/" + inviteToken + "/accept")
                        .cookie(cookieB)
                        .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeOrganization.id", is(orgA)))
                .andExpect(jsonPath("$.roleCode", is("UMPIRE")));

        // Single-use invitation cannot be accepted twice
        mockMvc.perform(post("/api/v1/invitations/" + inviteToken + "/accept")
                        .cookie(cookieB)
                        .with(csrf()))
                .andExpect(status().isBadRequest());

        // UMPIRE cannot manage members in Org A
        mockMvc.perform(get("/api/v1/organizations/" + orgA + "/invitations").cookie(cookieB))
                .andExpect(status().isForbidden());

        // Owner B now belongs to 2 organizations and can switch back to Org B
        mockMvc.perform(get("/api/v1/organizations").cookie(cookieB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)));

        mockMvc.perform(post("/api/v1/organizations/switch")
                        .cookie(cookieB)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"organizationId\":\"" + orgB + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeOrganization.id", is(orgB)))
                .andExpect(jsonPath("$.roleCode", is("ORG_OWNER")));

        // Protect last ORG_OWNER from demotion or removal
        MvcResult membersRes = mockMvc.perform(get("/api/v1/organizations/" + orgB + "/members").cookie(cookieB))
                .andExpect(status().isOk())
                .andReturn();
        String ownerMembershipId = objectMapper.readTree(membersRes.getResponse().getContentAsString())
                .get(0).get("membershipId").asText();

        mockMvc.perform(patch("/api/v1/organizations/" + orgB + "/members/" + ownerMembershipId)
                        .cookie(cookieB)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"roleCode\":\"ORG_ADMIN\"}"))
                .andExpect(status().isConflict());

        mockMvc.perform(delete("/api/v1/organizations/" + orgB + "/members/" + ownerMembershipId)
                        .cookie(cookieB)
                        .with(csrf()))
                .andExpect(status().isConflict());
    }
}
