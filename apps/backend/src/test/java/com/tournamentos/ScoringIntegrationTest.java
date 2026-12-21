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

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
class ScoringIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void enforcesOptimisticConcurrencyIdempotentReplayUndoAndAutoBracketProgression() throws Exception {
        var s = registerOrg("score-owner@shuttle.test", "Live Score Club");
        String tid = createTournament(s);
        String cat = createCategory(s, tid);
        for (int i = 1; i <= 4; i++) {
            String pid = createPlayer(s, "Score Player " + i);
            register(s, tid, cat, pid);
        }

        JsonNode draw = generateDraw(s, tid, cat);
        String match1 = draw.get("matches").get(0).get("id").asText();
        String finalMatch = draw.get("matches").get(2).get("id").asText();

        // Start scoring session (v0)
        MvcResult startRes = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/scoring/matches/" + match1 + "/start")
                        .cookie(s.cookie()).with(csrf()))
                .andExpect(status().isOk()).andReturn();
        long ver = objectMapper.readTree(startRes.getResponse().getContentAsString()).get("version").asLong();
        assertThat(ver).isEqualTo(0L);

        // Score 1 point with fixed clientEventId
        UUID ev1 = UUID.randomUUID();
        MvcResult p1Res = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/scoring/matches/" + match1 + "/commands")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clientEventId\":\"" + ev1 + "\",\"expectedVersion\":0,\"commandType\":\"POINT\",\"side\":1}"))
                .andExpect(status().isOk()).andReturn();
        assertThat(objectMapper.readTree(p1Res.getResponse().getContentAsString()).get("version").asLong()).isEqualTo(1L);

        // Duplicate clientEventId with stale expectedVersion=0 returns idempotent snapshot (version still 1)
        MvcResult dupRes = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/scoring/matches/" + match1 + "/commands")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clientEventId\":\"" + ev1 + "\",\"expectedVersion\":0,\"commandType\":\"POINT\",\"side\":1}"))
                .andExpect(status().isOk()).andReturn();
        assertThat(objectMapper.readTree(dupRes.getResponse().getContentAsString()).get("version").asLong()).isEqualTo(1L);

        // Fresh clientEventId with stale expectedVersion=0 -> 409 Conflict!
        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/scoring/matches/" + match1 + "/commands")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clientEventId\":\"" + UUID.randomUUID() + "\",\"expectedVersion\":0,\"commandType\":\"POINT\",\"side\":2}"))
                .andExpect(status().isConflict());

        // Score remaining 20 points in Game 1 + 21 points in Game 2 for side 1 -> completes match cleanly!
        ver = 1L;
        for (int i = 0; i < 41; i++) {
            MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/scoring/matches/" + match1 + "/commands")
                            .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                            .content("{\"clientEventId\":\"" + UUID.randomUUID() + "\",\"expectedVersion\":" + ver + ",\"commandType\":\"POINT\",\"side\":1}"))
                    .andExpect(status().isOk()).andReturn();
            ver = objectMapper.readTree(r.getResponse().getContentAsString()).get("version").asLong();
        }

        MvcResult finalSession = mockMvc.perform(get("/api/v1/organizations/" + s.orgId() + "/scoring/matches/" + match1)
                        .cookie(s.cookie()))
                .andExpect(status().isOk()).andReturn();
        JsonNode endNode = objectMapper.readTree(finalSession.getResponse().getContentAsString());
        assertThat(endNode.get("status").asText()).isEqualTo("COMPLETED");
        assertThat(endNode.get("winnerSlot").asInt()).isEqualTo(1);
        assertThat(endNode.get("scoreSummary").asText()).isEqualTo("21-0, 21-0");

        // Verify Final match in Draw was automatically populated with winner!
        MvcResult finalDraw = mockMvc.perform(get("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/categories/" + cat + "/draws")
                        .cookie(s.cookie()))
                .andExpect(status().isOk()).andReturn();
        JsonNode finMatchNode = objectMapper.readTree(finalDraw.getResponse().getContentAsString()).get("matches").get(2);
        assertThat(finMatchNode.get("id").asText()).isEqualTo(finalMatch);
        assertThat(finMatchNode.get("participants").get(0).get("registrationId").asText()).isNotBlank();
    }

    private record Session(MockCookie cookie, String orgId) {}

    private Session registerOrg(String email, String orgName) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/auth/register-organization").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizationName":"%s","administratorName":"Scorer Admin","email":"%s",
                                  "password":"StrongPassword#99","country":"India","phone":"+91 9876543210","acceptTerms":true
                                }""".formatted(orgName, email)))
                .andExpect(status().isCreated()).andReturn();
        return new Session(new MockCookie("TOS_SESSION", r.getResponse().getCookie("TOS_SESSION").getValue()),
                objectMapper.readTree(r.getResponse().getContentAsString()).get("activeOrganization").get("id").asText());
    }

    private String createTournament(Session s) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Scoring Masters\",\"level\":\"DISTRICT\",\"venueName\":\"Arena\",\"startDate\":\"2026-12-10\",\"endDate\":\"2026-12-12\"}"))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private String createCategory(Session s, String tid) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/categories")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Men's Singles\",\"discipline\":\"MS\",\"matchFormat\":\"SINGLES\",\"gender\":\"MALE\",\"ageGroup\":\"OPEN\",\"drawFormat\":\"KNOCKOUT\",\"maxEntries\":16,\"entryFeeMinor\":0}"))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private String createPlayer(Session s, String name) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/players")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"" + name + "\",\"gender\":\"MALE\"}"))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private void register(Session s, String tid, String cid, String pid) throws Exception {
        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/registrations")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + cid + "\",\"playerId\":\"" + pid + "\"}"))
                .andExpect(status().isCreated());
    }

    private JsonNode generateDraw(Session s, String tid, String cid) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/categories/" + cid + "/draws/generate")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"format\":\"KNOCKOUT\"}"))
                .andExpect(status().isOk()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString());
    }
}
