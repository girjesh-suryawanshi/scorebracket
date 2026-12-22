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

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
class CompetitionEnhancementsIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void fullSuite_ClubSeparation_Plate_QrCheckIn_Shuttle_PartnerWanted_TeamTies_EloAndDirectory() throws Exception {
        var session = registerOrg("comp-owner@matcharena.test", "National Shuttle Hub");

        MvcResult tRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"Bengaluru Grand Open",
                                  "level":"STATE",
                                  "venueName":"Koramangala Stadium",
                                  "city":"Bengaluru",
                                  "startDate":"2026-12-28",
                                  "endDate":"2026-12-30"
                                }"""))
                .andExpect(status().isCreated()).andReturn();
        JsonNode tNode = objectMapper.readTree(tRes.getResponse().getContentAsString());
        String tid = tNode.get("id").asText();
        String slug = tNode.get("slug").asText();

        // Category 1: Free Men's Singles (Knockout + Club separation + Plate + Shuttle + ELO)
        MvcResult msRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Men's Singles\",\"discipline\":\"MS\",\"matchFormat\":\"SINGLES\",\"gender\":\"MALE\",\"ageGroup\":\"OPEN\",\"drawFormat\":\"KNOCKOUT\",\"maxEntries\":16,\"entryFeeMinor\":0}"))
                .andExpect(status().isCreated()).andReturn();
        String msCid = objectMapper.readTree(msRes.getResponse().getContentAsString()).get("id").asText();

        // Category 2: Doubles Partner Wanted + Withdrawal Flow
        MvcResult mdRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Men's Doubles\",\"discipline\":\"MD\",\"matchFormat\":\"DOUBLES\",\"gender\":\"MALE\",\"ageGroup\":\"OPEN\",\"drawFormat\":\"KNOCKOUT\",\"maxEntries\":16,\"entryFeeMinor\":0}"))
                .andExpect(status().isCreated()).andReturn();
        String mdCid = objectMapper.readTree(mdRes.getResponse().getContentAsString()).get("id").asText();

        // Category 3: Team Ties (3S + 2D -> bestOf 5)
        MvcResult tieCatRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Corporate Team Tie\",\"discipline\":\"TEAM_TIE\",\"matchFormat\":\"SINGLES\",\"gender\":\"MIXED\",\"ageGroup\":\"OPEN\",\"drawFormat\":\"KNOCKOUT\",\"maxEntries\":8,\"entryFeeMinor\":0}"))
                .andExpect(status().isCreated()).andReturn();
        String tieCid = objectMapper.readTree(tieCatRes.getResponse().getContentAsString()).get("id").asText();

        // Publish & Open Registration
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"PUBLISHED\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"REGISTRATION_OPEN\"}"))
                .andExpect(status().isOk());

        // Public Directory Filtering (freeOnly & city)
        mockMvc.perform(get("/api/v1/public/tournaments?city=Bengaluru&freeOnly=true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].slug").value(slug));
        mockMvc.perform(get("/api/v1/public/tournaments?city=NonExistentCity"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        // Create 4 MS players (2 from Prakash Academy, 2 from Gopichand Academy) to verify Club Separation in Draws
        String p1 = createPlayer(session, "Prakash Alpha", "alpha@club.test", "MALE", "Prakash Academy");
        String p2 = createPlayer(session, "Prakash Beta", "beta@club.test", "MALE", "Prakash Academy");
        String p3 = createPlayer(session, "Gopi Gamma", "gamma@club.test", "MALE", "Gopichand Academy");
        String p4 = createPlayer(session, "Gopi Delta", "delta@club.test", "MALE", "Gopichand Academy");

        String r1Code = registerPlayer(session, tid, msCid, p1).get("registrationCode").asText();
        registerPlayer(session, tid, msCid, p2);
        registerPlayer(session, tid, msCid, p3);
        registerPlayer(session, tid, msCid, p4);

        // QR Check-In Pass PNG & Desk Check-In by Registration Code
        MvcResult passPng = mockMvc.perform(get("/api/v1/public/player/pass-qr.png?registrationCode=" + r1Code + "&email=alpha@club.test"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/png"))
                .andReturn();
        assertThat(passPng.getResponse().getContentAsByteArray()[1]).isEqualTo((byte) 'P');

        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/check-in-by-code")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"registrationCode\":\"" + r1Code + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.checkedIn").value(true));

        // Generate Draw with Club Separation -> verify Round 1 never pits Prakash vs Prakash
        MvcResult drawRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories/" + msCid + "/draws/generate")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"format\":\"KNOCKOUT\",\"randomSeed\":42,\"separationMode\":\"FIRST_ROUND\"}"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode matches = objectMapper.readTree(drawRes.getResponse().getContentAsString()).get("matches");
        String r1m1Id = null, r1m2Id = null;
        for (JsonNode m : matches) {
            if (m.get("roundNumber").asInt() == 1) {
                String n1 = m.get("participants").get(0).get("displayName").asText();
                String n2 = m.get("participants").get(1).get("displayName").asText();
                assertThat(n1.startsWith("Prakash") && n2.startsWith("Prakash")).isFalse();
                assertThat(n1.startsWith("Gopi") && n2.startsWith("Gopi")).isFalse();
                if (r1m1Id == null) r1m1Id = m.get("id").asText();
                else r1m2Id = m.get("id").asText();
            }
        }

        // Start Scoring on R1M1 -> Adjust Shuttle Count -> Score quick rally & complete R1M1 + R1M2
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/scoring/matches/" + r1m1Id + "/start")
                        .cookie(session.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.shuttlesUsed").value(0));

        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/scoring/matches/" + r1m1Id + "/shuttle?delta=2")
                        .cookie(session.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.shuttlesUsed").value(2));

        // Complete both R1 matches cleanly via Draw advance -> generate Plate / Consolation Bracket!
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories/" + msCid + "/draws/matches/" + r1m1Id + "/advance")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"winnerSlot\":1,\"scoreSummary\":\"21-14, 21-16\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories/" + msCid + "/draws/matches/" + r1m2Id + "/advance")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"winnerSlot\":2,\"scoreSummary\":\"21-18, 21-15\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories/" + msCid + "/draws/generate-plate")
                        .cookie(session.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.matches[?(@.bracketStage=='PLATE')].matchCode").value("PLT-1"));

        // Match Operations Command Center exposes rest metadata & phone safely inside authenticated endpoint
        mockMvc.perform(get("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/operations")
                        .cookie(session.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.matches.length()").value(4));

        // Sync ELO ratings -> verify Players Stats + Head-to-Head + Public Rankings leaderboard (no PII!)
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/results/categories/" + msCid + "/apply-elo")
                        .cookie(session.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.appliedMatches").value(2));

        mockMvc.perform(get("/api/v1/organizations/" + session.orgId() + "/players/" + p1 + "/stats")
                        .cookie(session.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.matchesPlayed").value(1))
                .andExpect(jsonPath("$.ratingHistory.length()").value(1));

        MvcResult rankRes = mockMvc.perform(get("/api/v1/public/rankings"))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(rankRes.getResponse().getContentAsString()).doesNotContain("alpha@club.test");

        // Partner Wanted Pool in Doubles & Public Self-Service Withdrawal Request
        String mdRegA = registerSeekingPartner(session, tid, mdCid, p1);
        String mdRegB = registerSeekingPartner(session, tid, mdCid, p3);

        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/pair-partners")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("regAId", UUID.fromString(mdRegA), "regBId", UUID.fromString(mdRegB)))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.partnershipStatus").value("CONFIRMED"))
                .andExpect(jsonPath("$.partnerWanted").value(false));

        mockMvc.perform(post("/api/v1/public/player/withdraw")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"registrationCode\":\"" + r1Code + "\",\"email\":\"alpha@club.test\",\"reason\":\"Injury\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING"));

        // Team Ties Config -> Generate -> Lineup -> Score 3 rubbers -> Tie clinch!
        registerPlayer(session, tid, tieCid, p1);
        registerPlayer(session, tid, tieCid, p3);

        mockMvc.perform(put("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories/" + tieCid + "/team-ties/config")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("tieFormat", "3S_2D", "bestOfRubbers", 5, "rubberTemplates", List.of("MS1", "WS1", "MD1", "WD1", "XD1")))))
                .andExpect(status().isOk());

        MvcResult tiesRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories/" + tieCid + "/team-ties/generate")
                        .cookie(session.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode tie0 = objectMapper.readTree(tiesRes.getResponse().getContentAsString()).get(0);
        String tieId = tie0.get("id").asText();
        for (int r = 0; r < 3; r++) {
            String rubId = tie0.get("rubbers").get(r).get("id").asText();
            mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/team-ties/" + tieId + "/rubbers/" + rubId + "/score")
                            .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                            .content("{\"winnerSide\":1,\"scoreSummary\":\"21-15, 21-17\"}"))
                    .andExpect(status().isOk());
        }
        mockMvc.perform(get("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories/" + tieCid + "/team-ties")
                        .cookie(session.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status").value("COMPLETED"))
                .andExpect(jsonPath("$[0].team1Score").value(3));
    }

    private String createPlayer(OrgSession s, String name, String email, String gender, String club) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/players")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"%s","email":"%s","gender":"%s","clubName":"%s","phone":"+919900001111"}
                                """.formatted(name, email, gender, club)))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText();
    }

    private JsonNode registerPlayer(OrgSession s, String tid, String cid, String pid) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/registrations")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + cid + "\",\"playerId\":\"" + pid + "\"}"))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString());
    }

    private String registerSeekingPartner(OrgSession s, String tid, String cid, String pid) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/registrations")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + cid + "\",\"playerId\":\"" + pid + "\",\"partnerWanted\":true,\"partnerNotes\":\"Seeking front-court player\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.partnershipStatus").value("SEEKING_PARTNER"))
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText();
    }

    private record OrgSession(String orgId, MockCookie cookie) {}

    private OrgSession registerOrg(String email, String orgName) throws Exception {
        MvcResult reg = mockMvc.perform(post("/api/v1/auth/register-organization")
                        .with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizationName":"%s",
                                  "administratorName":"Comp Admin",
                                  "email":"%s",
                                  "password":"StrongPassword#99",
                                  "country":"India",
                                  "phone":"+91 9876543210",
                                  "acceptTerms":true
                                }""".formatted(orgName, email)))
                .andExpect(status().isCreated()).andReturn();
        MockCookie cookie = new MockCookie("TOS_SESSION", reg.getResponse().getCookie("TOS_SESSION").getValue());
        String orgId = objectMapper.readTree(reg.getResponse().getContentAsString())
                .get("activeOrganization").get("id").asText();
        return new OrgSession(orgId, cookie);
    }
}
