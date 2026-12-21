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
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
class TournamentIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void supportsWizardLifecyclePublishValidationCategoryRulesStaffAndCleanDuplication() throws Exception {
        var orgA = registerOrg("t-orga@shuttle.test", "Deccan Arena");
        var orgB = registerOrg("t-orgb@shuttle.test", "Other Arena");

        // Create tournament draft
        MvcResult createRes = mockMvc.perform(post("/api/v1/organizations/" + orgA.orgId() + "/tournaments")
                        .cookie(orgA.cookie())
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"Pune District Badminton Championship",
                                  "level":"DISTRICT",
                                  "tournamentType":"OPEN",
                                  "venueName":"Shiv Chhatrapati Complex",
                                  "city":"Pune",
                                  "startDate":"2026-12-10",
                                  "endDate":"2026-12-14"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("DRAFT"))
                .andReturn();
        String tournamentId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asText();

        // Publish without categories must be rejected (completeness validator)
        mockMvc.perform(post("/api/v1/organizations/" + orgA.orgId() + "/tournaments/" + tournamentId + "/transition")
                        .cookie(orgA.cookie())
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"PUBLISHED\"}"))
                .andExpect(status().isBadRequest());

        // Add Men's Singles category and update category rules
        MvcResult catRes = mockMvc.perform(post("/api/v1/organizations/" + orgA.orgId() + "/tournaments/" + tournamentId + "/categories")
                        .cookie(orgA.cookie())
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"Men's Singles (Open)",
                                  "discipline":"MS",
                                  "matchFormat":"SINGLES",
                                  "gender":"MALE",
                                  "ageGroup":"OPEN",
                                  "drawFormat":"KNOCKOUT",
                                  "maxEntries":64,
                                  "entryFeeMinor":49900,
                                  "currency":"INR"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        String catId = objectMapper.readTree(catRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(patch("/api/v1/organizations/" + orgA.orgId() + "/tournaments/" + tournamentId + "/categories/" + catId + "/rules")
                        .cookie(orgA.cookie())
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "bestOfGames":3,
                                  "pointsToWin":21,
                                  "capPoints":30,
                                  "winByTwo":true,
                                  "seededSlots":8,
                                  "walkoverGraceMinutes":15
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rules.seededSlots").value(8));

        // Assign staff (owner) to tournament director
        mockMvc.perform(post("/api/v1/organizations/" + orgA.orgId() + "/tournaments/" + tournamentId + "/staff")
                        .cookie(orgA.cookie())
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"userId\":\"" + orgA.userId() + "\",\"staffRole\":\"TOURNAMENT_DIRECTOR\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].staffRole").value("TOURNAMENT_DIRECTOR"));

        // Now publish -> succeeds and then open registration
        mockMvc.perform(post("/api/v1/organizations/" + orgA.orgId() + "/tournaments/" + tournamentId + "/transition")
                        .cookie(orgA.cookie())
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"PUBLISHED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PUBLISHED"));

        // Duplicate tournament -> new DRAFT with copied categories + category rules, ZERO staff leaked
        MvcResult dupRes = mockMvc.perform(post("/api/v1/organizations/" + orgA.orgId() + "/tournaments/" + tournamentId + "/duplicate")
                        .cookie(orgA.cookie())
                        .with(csrf()))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode dup = objectMapper.readTree(dupRes.getResponse().getContentAsString());
        assertThat(dup.get("status").asText()).isEqualTo("DRAFT");
        assertThat(dup.get("categories").size()).isEqualTo(1);
        assertThat(dup.get("categories").get(0).get("rules").get("seededSlots").asInt()).isEqualTo(8);
        assertThat(dup.get("staff").size()).isZero();

        // Cross-tenant isolation check
        mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/tournaments/" + tournamentId)
                        .cookie(orgB.cookie()))
                .andExpect(status().isForbidden());
    }

    private OrgSession registerOrg(String email, String orgName) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register-organization")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizationName":"%s",
                                  "administratorName":"Director",
                                  "email":"%s",
                                  "password":"StrongPassword#99",
                                  "country":"India",
                                  "phone":"+91 9876543210",
                                  "acceptTerms":true
                                }
                                """.formatted(orgName, email)))
                .andExpect(status().isCreated())
                .andReturn();
        MockCookie cookie = new MockCookie("TOS_SESSION", res.getResponse().getCookie("TOS_SESSION").getValue());
        JsonNode body = objectMapper.readTree(res.getResponse().getContentAsString());
        return new OrgSession(
                body.get("activeOrganization").get("id").asText(),
                body.get("userId").asText(),
                cookie
        );
    }

    private record OrgSession(String orgId, String userId, MockCookie cookie) {
    }
}
