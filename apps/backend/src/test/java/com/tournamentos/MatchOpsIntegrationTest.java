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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
class MatchOpsIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void enforcesCourtOccupancyLockWalkoverBracketProgressionAndRejectsIllegalTransitions() throws Exception {
        var s = registerOrg("ops-owner@shuttle.test", "Command Center Ops");
        String tid = createTournament(s);
        String vid = createVenue(s);
        String court1 = createCourt(s, vid, "Court 1", 1);

        String cat = createCategory(s, tid, "Men's Singles", "MS");
        for (int i = 1; i <= 4; i++) {
            String pid = createPlayer(s, "Ops Player " + i, "op" + i + "@shuttle.test");
            register(s, tid, cat, pid);
        }

        JsonNode draw = generateDraw(s, tid, cat);
        String match1 = draw.get("matches").get(0).get("id").asText();
        String match2 = draw.get("matches").get(1).get("id").asText();
        String finalMatch = draw.get("matches").get(2).get("id").asText();

        // Check in players on M1 & call M1 to Court 1 -> Court 1 is now IN_USE / occupied
        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/operations/matches/" + match1 + "/check-in")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"player1CheckedIn\":true,\"player2CheckedIn\":true}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/operations/matches/" + match1 + "/call")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"courtId\":\"" + court1 + "\",\"umpireName\":\"R. Krishnan\"}"))
                .andExpect(status().isOk());

        // Calling M2 onto occupied Court 1 -> rejected with 409 Conflict!
        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/operations/matches/" + match2 + "/call")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"courtId\":\"" + court1 + "\"}"))
                .andExpect(status().isConflict());

        // Record incident & WALKOVER on M1 -> advances Slot 1 into Final match AND releases Court 1!
        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/operations/matches/" + match1 + "/incidents")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"incidentType\":\"INJURY\",\"severity\":\"WARNING\",\"description\":\"Ankle sprain during warmup\"}"))
                .andExpect(status().isOk());

        MvcResult woRes = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/operations/matches/" + match1 + "/outcome")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"outcomeType\":\"WALKOVER\",\"winnerSlot\":1,\"reason\":\"Opponent ankle injury\"}"))
                .andExpect(status().isOk()).andReturn();
        JsonNode board = objectMapper.readTree(woRes.getResponse().getContentAsString());
        assertThat(board.get("completedCount").asInt()).isEqualTo(1);
        assertThat(board.get("incidentCount").asInt()).isEqualTo(1);

        // Illegal state transition: calling already completed/walkover M1 -> 409 Conflict!
        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/operations/matches/" + match1 + "/call")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"courtId\":\"" + court1 + "\"}"))
                .andExpect(status().isConflict());

        // Freed Court 1 now accepts M2 cleanly, and Final match has Slot 1 populated!
        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/operations/matches/" + match2 + "/call")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"courtId\":\"" + court1 + "\"}"))
                .andExpect(status().isOk());

        MvcResult finalDraw = mockMvc.perform(get("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/categories/" + cat + "/draws")
                        .cookie(s.cookie()))
                .andExpect(status().isOk()).andReturn();
        JsonNode finalNode = objectMapper.readTree(finalDraw.getResponse().getContentAsString()).get("matches").get(2);
        assertThat(finalNode.get("id").asText()).isEqualTo(finalMatch);
        assertThat(finalNode.get("participants").get(0).get("registrationId").asText()).isNotBlank();
    }

    private record Session(MockCookie cookie, String orgId) {}

    private Session registerOrg(String email, String orgName) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/auth/register-organization").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizationName":"%s","administratorName":"Ops Chief","email":"%s",
                                  "password":"StrongPassword#99","country":"India","phone":"+91 9876543210","acceptTerms":true
                                }""".formatted(orgName, email)))
                .andExpect(status().isCreated()).andReturn();
        return new Session(new MockCookie("TOS_SESSION", r.getResponse().getCookie("TOS_SESSION").getValue()),
                objectMapper.readTree(r.getResponse().getContentAsString()).get("activeOrganization").get("id").asText());
    }

    private String createTournament(Session s) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Command Open\",\"level\":\"DISTRICT\",\"venueName\":\"Arena\",\"startDate\":\"2026-12-10\",\"endDate\":\"2026-12-12\"}"))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private String createVenue(Session s) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/venues")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Ops Arena\",\"city\":\"Pune\",\"primary\":true}"))
                .andExpect(status().isOk()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private String createCourt(Session s, String vid, String name, int num) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/venues/" + vid + "/courts")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + name + "\",\"courtNumber\":" + num + ",\"hallName\":\"Main\"}"))
                .andExpect(status().isOk()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private String createCategory(Session s, String tid, String name, String disc) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/categories")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + name + "\",\"discipline\":\"" + disc + "\",\"matchFormat\":\"SINGLES\",\"gender\":\"MALE\",\"ageGroup\":\"OPEN\",\"drawFormat\":\"KNOCKOUT\",\"maxEntries\":16,\"entryFeeMinor\":0}"))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private String createPlayer(Session s, String name, String email) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/players")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"" + name + "\",\"email\":\"" + email + "\",\"gender\":\"MALE\"}"))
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
