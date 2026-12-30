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
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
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
@Testcontainers
@ActiveProfiles("test")
class TournamentDeleteAndScoringPhotoIntegrationTest {

    private static final byte[] PNG_1X1 = Base64.getDecoder().decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2ScAAAAASUVORK5CYII="
    );

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private record OrgActor(String orgId, MockCookie cookie) {}

    @Test
    void verifiesTournamentEditDeleteArchiveAndScoringPlayerPhotosSinglesAndDoubles() throws Exception {
        OrgActor org = registerOrg("tdsp@matcharena.test", "Shuttle Ops Club");

        // 1. Create empty Draft, Edit it, then Hard-Delete it
        MvcResult draftRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Temp Draft Open",
                                  "level": "CLUB",
                                  "tournamentType": "OPEN",
                                  "venueName": "Hall A",
                                  "city": "Indore",
                                  "startDate": "2026-12-26",
                                  "endDate": "2026-12-27"
                                }"""))
                .andExpect(status().isCreated()).andReturn();
        String draftId = objectMapper.readTree(draftRes.getResponse().getContentAsString()).get("id").asText();
        String draftSlug = objectMapper.readTree(draftRes.getResponse().getContentAsString()).get("slug").asText();

        mockMvc.perform(patch("/api/v1/organizations/" + org.orgId() + "/tournaments/" + draftId)
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "name": "Temp Draft Renamed" }"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Temp Draft Renamed"));

        mockMvc.perform(delete("/api/v1/organizations/" + org.orgId() + "/tournaments/" + draftId)
                        .cookie(org.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mode").value("DELETED"));

        mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/tournaments/" + draftId)
                        .cookie(org.cookie()))
                .andExpect(status().isNotFound());

        // 2. Tournament with Doubles registration + photos + IN_PROGRESS delete guard + ARCHIVE
        MvcResult liveRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Live Photo Championship",
                                  "slug": "%s",
                                  "level": "STATE",
                                  "tournamentType": "OPEN",
                                  "venueName": "Main Arena",
                                  "city": "Indore",
                                  "startDate": "2026-12-26",
                                  "endDate": "2026-12-28",
                                  "isPublic": true
                                }""".formatted(draftSlug)))
                .andExpect(status().isCreated()).andReturn();
        String tid = objectMapper.readTree(liveRes.getResponse().getContentAsString()).get("id").asText();
        String tSlug = objectMapper.readTree(liveRes.getResponse().getContentAsString()).get("slug").asText();

        MvcResult catRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Men's Doubles",
                                  "discipline": "MD",
                                  "matchFormat": "DOUBLES",
                                  "gender": "MALE",
                                  "ageGroup": "OPEN",
                                  "drawFormat": "KNOCKOUT",
                                  "maxEntries": 8,
                                  "entryFeeMinor": 0
                                }"""))
                .andExpect(status().isCreated()).andReturn();
        String catId = objectMapper.readTree(catRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "targetStatus": "PUBLISHED" }"""))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "targetStatus": "REGISTRATION_OPEN" }"""))
                .andExpect(status().isOk());

        // Create 4 players (3 adults + 1 minor) and upload portraits for all 4
        String p1 = createPlayerWithPhoto(org, "Rohan Verma", "rohan@test.local", "+919800010001", "1996-03-15");
        String p2 = createPlayerWithPhoto(org, "Kabir Mehta", "kabir@test.local", "+919800010002", "1997-04-12");
        String p3 = createPlayerWithPhoto(org, "Aarav Joshi", "aarav@test.local", "+919800010003", "1995-07-01");
        String p4Minor = createPlayerWithPhoto(org, "Devansh Rao", "devansh@test.local", "+919800010004", "2012-06-10");

        // Record consent for minor player p4
        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/players/" + p4Minor + "/consent")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "guardianName": "Sunita Rao", "guardianPhone": "+91 9811112222" }"""))
                .andExpect(status().isOk());

        registerDoubles(org, tid, catId, p1, p2);
        registerDoubles(org, tid, catId, p3, p4Minor);

        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "targetStatus": "REGISTRATION_CLOSED" }"""))
                .andExpect(status().isOk());

        MvcResult drawRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories/" + catId + "/draws/generate")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "format": "KNOCKOUT", "randomSeed": 42 }"""))
                .andExpect(status().isOk()).andReturn();
        String matchId = objectMapper.readTree(drawRes.getResponse().getContentAsString()).get("matches").get(0).get("id").asText();

        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories/" + catId + "/draws/publish")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "targetStatus": "IN_PROGRESS" }"""))
                .andExpect(status().isOk());

        // IN_PROGRESS tournament must reject delete (409)
        mockMvc.perform(delete("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid)
                        .cookie(org.cookie()).with(csrf()))
                .andExpect(status().isConflict());

        // Start scoring session and verify Doubles side1Players & side2Players include photos
        MvcResult startRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/scoring/matches/" + matchId + "/start")
                        .cookie(org.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.doubles").value(true))
                .andExpect(jsonPath("$.side1Players.length()").value(2))
                .andExpect(jsonPath("$.side2Players.length()").value(2))
                .andReturn();
        JsonNode sess = objectMapper.readTree(startRes.getResponse().getContentAsString());
        assertThat(sess.get("side1Players").get(0).get("photoUrl").asText()).contains("/photo");
        assertThat(sess.get("side1Players").get(1).get("photoUrl").asText()).contains("/photo");
        assertThat(sess.get("side2Players").get(0).get("photoUrl").asText()).contains("/photo");

        // Verify authenticated org photo endpoint serves PNG bytes
        byte[] served = mockMvc.perform(get(sess.get("side1Players").get(0).get("photoUrl").asText()).cookie(org.cookie()))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(served).isEqualTo(PNG_1X1);

        // Verify public live scores hide minor photoUrl while exposing adult photoUrl
        MvcResult pubLiveRes = mockMvc.perform(get("/api/v1/public/tournaments/" + tSlug + "/live"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode pubMatch = objectMapper.readTree(pubLiveRes.getResponse().getContentAsString()).get(0);
        boolean foundHiddenMinor = false;
        boolean foundPublicAdult = false;
        for (String sideKey : new String[]{"side1Players", "side2Players"}) {
            for (JsonNode member : pubMatch.get(sideKey)) {
                if (p4Minor.equals(member.get("playerId").asText())) {
                    assertThat(member.get("photoUrl").isNull()).isTrue();
                    foundHiddenMinor = true;
                } else if (p1.equals(member.get("playerId").asText())) {
                    assertThat(member.get("photoUrl").asText()).contains("/api/v1/public/tournaments/" + tSlug + "/players/" + p1 + "/photo");
                    foundPublicAdult = true;
                }
            }
        }
        assertThat(foundHiddenMinor).isTrue();
        assertThat(foundPublicAdult).isTrue();

        mockMvc.perform(get("/api/v1/public/tournaments/" + tSlug + "/players/" + p1 + "/photo"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/public/tournaments/" + tSlug + "/players/" + p4Minor + "/photo"))
                .andExpect(status().isNotFound());

        // Complete tournament and archive cleanly (since registrations/matches exist)
        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "targetStatus": "COMPLETED" }"""))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid)
                        .cookie(org.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mode").value("ARCHIVED"));

        mockMvc.perform(get("/api/v1/public/tournaments/" + tSlug))
                .andExpect(status().isNotFound());
    }

    private String createPlayerWithPhoto(OrgActor org, String name, String email, String phone, String dob) throws Exception {
        MvcResult pRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/players")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "%s",
                                  "email": "%s",
                                  "phone": "%s",
                                  "gender": "MALE",
                                  "dateOfBirth": "%s"
                                }""".formatted(name, email, phone, dob)))
                .andExpect(status().isCreated()).andReturn();
        String pid = objectMapper.readTree(pRes.getResponse().getContentAsString()).get("id").asText();

        MockMultipartFile file = new MockMultipartFile("file", "portrait.png", "image/png", PNG_1X1);
        mockMvc.perform(multipart("/api/v1/organizations/" + org.orgId() + "/players/" + pid + "/photo")
                        .file(file).cookie(org.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photoUrl").isNotEmpty());
        return pid;
    }

    private void registerDoubles(OrgActor org, String tid, String catId, String p1, String p2) throws Exception {
        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/registrations")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId": "%s",
                                  "playerId": "%s",
                                  "partnerPlayerId": "%s",
                                  "autoConfirmPartner": true,
                                  "approved": true
                                }""".formatted(catId, p1, p2)))
                .andExpect(status().isCreated());
    }

    private OrgActor registerOrg(String email, String orgName) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register-organization").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizationName": "%s",
                                  "administratorName": "Test Admin",
                                  "email": "%s",
                                  "password": "StrongPass#2026",
                                  "phone": "+91 9812345678",
                                  "country": "India",
                                  "acceptTerms": true
                                }""".formatted(orgName, email)))
                .andExpect(status().isCreated()).andReturn();
        MockCookie cookie = (MockCookie) res.getResponse().getCookie("TOS_SESSION");
        String orgId = objectMapper.readTree(res.getResponse().getContentAsString()).get("activeOrganization").get("id").asText();
        return new OrgActor(orgId, cookie);
    }
}
