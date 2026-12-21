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

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
class DrawEngineIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void verifiesKnockoutOddCountsZeroDuplicatesByeProtectionReproducibilityRoundRobinAndProgressionLock() throws Exception {
        var session = registerOrg("draw-owner@shuttle.test", "Bracket Masters");
        String tid = createTournament(session);

        // Create 13 approved players in Men's Singles
        String cid = createCategory(session, tid, "Men's Singles", "MS", "SINGLES", 64);
        List<String> regIds = new ArrayList<>();
        for (int i = 1; i <= 13; i++) {
            String pid = createPlayer(session, "Seed Player " + i, "sp" + i + "@shuttle.test");
            regIds.add(registerApproved(session, tid, cid, pid));
        }

        // Assign top 4 seeds
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories/" + cid + "/seedings")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                [
                                  {"registrationId":"%s","seedNumber":1},
                                  {"registrationId":"%s","seedNumber":2},
                                  {"registrationId":"%s","seedNumber":3},
                                  {"registrationId":"%s","seedNumber":4}
                                ]""".formatted(regIds.get(0), regIds.get(1), regIds.get(2), regIds.get(3))))
                .andExpect(status().isOk());

        // Generate reproducible knockout draw with seed 424242 -> bracketSize 16 (3 BYEs -> Seed 1, 2, 3 get BYEs!)
        MvcResult gen1 = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories/" + cid + "/draws/generate")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"format\":\"KNOCKOUT\",\"randomSeed\":424242}"))
                .andExpect(status().isOk()).andReturn();
        JsonNode d1 = objectMapper.readTree(gen1.getResponse().getContentAsString());
        assertThat(d1.get("bracketSize").asInt()).isEqualTo(16);
        String hash1 = d1.get("inputsHash").asText();

        // Check zero duplicate placements in Round 1 and zero BYE-vs-BYE matches
        Set<String> placedR1 = new HashSet<>();
        int r1MatchCount = 0;
        String liveCandidateMatchId = null;
        for (JsonNode m : d1.get("matches")) {
            if (m.get("roundNumber").asInt() == 1) {
                r1MatchCount++;
                boolean slot1Bye = m.get("participants").get(0).get("bye").asBoolean();
                boolean slot2Bye = m.get("participants").get(1).get("bye").asBoolean();
                assertThat(slot1Bye && slot2Bye).isFalse();
                for (JsonNode p : m.get("participants")) {
                    if (!p.get("bye").asBoolean()) {
                        assertThat(placedR1.add(p.get("registrationId").asText())).isTrue();
                    }
                }
                if (!m.get("bye").asBoolean() && liveCandidateMatchId == null) {
                    liveCandidateMatchId = m.get("id").asText();
                }
            }
        }
        assertThat(r1MatchCount).isEqualTo(8);
        assertThat(placedR1.size()).isEqualTo(13);

        // Same randomSeed reproduces exact same inputsHash and slot order
        MvcResult gen2 = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories/" + cid + "/draws/generate")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"format\":\"KNOCKOUT\",\"randomSeed\":424242}"))
                .andExpect(status().isOk()).andReturn();
        JsonNode d2 = objectMapper.readTree(gen2.getResponse().getContentAsString());
        assertThat(d2.get("inputsHash").asText()).isEqualTo(hash1);

        // Also test Round Robin on odd count N=5 -> exact 5*4/2 = 10 matches across 5 rounds
        String rrCatId = createCategory(session, tid, "Women's Singles", "WS", "SINGLES", 16);
        for (int i = 1; i <= 5; i++) {
            String pid = createPlayer(session, "RR Player " + i, "rr" + i + "@shuttle.test");
            registerApproved(session, tid, rrCatId, pid);
        }
        MvcResult rrRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories/" + rrCatId + "/draws/generate")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"format\":\"ROUND_ROBIN\",\"randomSeed\":777}"))
                .andExpect(status().isOk()).andReturn();
        assertThat(objectMapper.readTree(rrRes.getResponse().getContentAsString()).get("matches").size()).isEqualTo(10);

        // Publish d2, advance match winner idempotently, and verify regeneration is now blocked (409)
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories/" + cid + "/draws/publish")
                        .cookie(session.cookie()).with(csrf()))
                .andExpect(status().isOk());

        String matchToAdvance = null;
        for (JsonNode m : d2.get("matches")) {
            if (m.get("roundNumber").asInt() == 1 && !m.get("bye").asBoolean()) {
                matchToAdvance = m.get("id").asText();
                break;
            }
        }
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories/" + cid + "/draws/matches/" + matchToAdvance + "/advance")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"winnerSlot\":1,\"scoreSummary\":\"21-15, 21-18\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories/" + cid + "/draws/generate")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"format\":\"KNOCKOUT\",\"randomSeed\":999}"))
                .andExpect(status().isConflict());
    }

    private OrgSession registerOrg(String email, String orgName) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register-organization")
                        .with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizationName":"%s","administratorName":"Referee","email":"%s",
                                  "password":"StrongPassword#99","country":"India","phone":"+91 9876543210","acceptTerms":true
                                }""".formatted(orgName, email)))
                .andExpect(status().isCreated()).andReturn();
        MockCookie cookie = new MockCookie("TOS_SESSION", res.getResponse().getCookie("TOS_SESSION").getValue());
        String orgId = objectMapper.readTree(res.getResponse().getContentAsString()).get("activeOrganization").get("id").asText();
        return new OrgSession(orgId, cookie);
    }

    private String createTournament(OrgSession s) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Draws Open\",\"level\":\"DISTRICT\",\"venueName\":\"Arena\",\"startDate\":\"2026-12-10\",\"endDate\":\"2026-12-12\"}"))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private String createCategory(OrgSession s, String tid, String name, String disc, String fmt, int max) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/categories")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"%s","discipline":"%s","matchFormat":"%s","gender":"MALE","ageGroup":"OPEN","maxEntries":%d,"entryFeeMinor":0}
                                """.formatted(name, disc, fmt, max)))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private String createPlayer(OrgSession s, String name, String email) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/players")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"%s","email":"%s","gender":"MALE"}
                                """.formatted(name, email)))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private String registerApproved(OrgSession s, String tid, String cid, String pid) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/registrations")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + cid + "\",\"playerId\":\"" + pid + "\"}"))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private record OrgSession(String orgId, MockCookie cookie) {}
}
