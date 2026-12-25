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

import java.nio.charset.StandardCharsets;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
class MasterEnhancementsIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private record OrgActor(String orgId, MockCookie cookie) {}

    @Test
    void verifiesMixedDoublesRulesCsvTemplatesReadinessDrawPdfScoreSheetPdfAndPublicLiveScores() throws Exception {
        OrgActor org = registerOrg("masterenh@matcharena.test", "Master Enhancements Club");

        // Create Tournament
        MvcResult tRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments")
                        .cookie(org.cookie()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"Master Enhancements Open 2026","level":"STATE","tournamentType":"OPEN",
                                  "venueName":"Arena Central","city":"Indore","startDate":"2026-12-27","endDate":"2026-12-29",
                                  "isPublic":true
                                }"""))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode tNode = objectMapper.readTree(tRes.getResponse().getContentAsString());
        String tid = tNode.get("id").asText();
        String slug = tNode.get("slug").asText();

        // Mixed Doubles (XD) Category
        MvcResult catRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories")
                        .cookie(org.cookie()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Mixed Doubles Open","discipline":"XD","matchFormat":"DOUBLES","gender":"MIXED","ageGroup":"OPEN","drawFormat":"KNOCKOUT","maxEntries":16,"entryFeeMinor":0}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        String xdCatId = objectMapper.readTree(catRes.getResponse().getContentAsString()).get("id").asText();

        String m1 = createPlayer(org, "Rohan Male", "rohan.m@ma.test", "MALE");
        String m2 = createPlayer(org, "Karan Male", "karan.m@ma.test", "MALE");
        String f1 = createPlayer(org, "Sneha Female", "sneha.f@ma.test", "FEMALE");
        String f2 = createPlayer(org, "Diya Female", "diya.f@ma.test", "FEMALE");

        // 1. Mixed Doubles rejects MALE + MALE with 400
        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/registrations")
                        .cookie(org.cookie()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"categoryId":"%s","playerId":"%s","partnerPlayerId":"%s","teamName":"Bad Pair"}
                                """.formatted(xdCatId, m1, m2)))
                .andExpect(status().isBadRequest());

        // 2. Mixed Doubles accepts MALE + FEMALE with custom teamName
        MvcResult validRegRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/registrations")
                        .cookie(org.cookie()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"categoryId":"%s","playerId":"%s","partnerPlayerId":"%s","teamName":"Indore Strikers"}
                                """.formatted(xdCatId, m1, f1)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.teamName").value("Indore Strikers"))
                .andReturn();
        String regId = objectMapper.readTree(validRegRes.getResponse().getContentAsString()).get("id").asText();

        // 3. Edit doubles team members before draw publication -> succeeds
        mockMvc.perform(put("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/registrations/" + regId + "/team")
                        .cookie(org.cookie()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"playerId":"%s","partnerPlayerId":"%s","teamName":"Indore Strikers Pro"}
                                """.formatted(m1, f2)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.teamName").value("Indore Strikers Pro"));

        // Incomplete doubles seeking-partner registration -> excluded from draw entrants & flagged in readiness
        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/registrations")
                        .cookie(org.cookie()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"categoryId":"%s","playerId":"%s","partnerWanted":true,"partnerNotes":"Looking for partner"}
                                """.formatted(xdCatId, m2)))
                .andExpect(status().isCreated());

        // 4. Downloadable CSV Templates + Intelligent Mixed Doubles CSV Preview & Commit
        MvcResult tplRes = mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/registrations/import/template?gameFormat=MIXED_DOUBLES")
                        .cookie(org.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(tplRes.getResponse().getContentAsString()).contains("team_name,player1_name");

        String csvPayload = "team_name,player1_name,player1_email,player1_phone,player1_gender,player1_dob,player2_name,player2_email,player2_phone,player2_gender,player2_dob,club_name\n"
                + "Valid Pair A,Vikram Pair,vikram.xd@ma.test,+919826000010,MALE,1996-05-05,Pooja Pair,pooja.xd@ma.test,+919826000011,FEMALE,1998-06-06,City Club\n"
                + "Invalid Gender Pair,Amit Pair,amit.xd@ma.test,+919826000012,MALE,1995-01-01,Raj Pair,raj.xd@ma.test,+919826000013,MALE,1996-01-01,City Club\n"
                + "Duplicate Pair,Rohan Dup,rohan.m@ma.test,+919826000014,MALE,1994-01-01,Meera Dup,meera.xd@ma.test,+919826000015,FEMALE,1997-01-01,City Club\n";
        MockMultipartFile csvFile = new MockMultipartFile("file", "xd_import.csv", "text/csv", csvPayload.getBytes(StandardCharsets.UTF_8));

        MvcResult previewRes = mockMvc.perform(multipart("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/registrations/import/preview")
                        .file(csvFile)
                        .param("categoryId", xdCatId)
                        .cookie(org.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode pv = objectMapper.readTree(previewRes.getResponse().getContentAsString());
        assertThat(pv.get("totalRecords").asInt()).isEqualTo(3);
        assertThat(pv.get("validRecords").asInt()).isEqualTo(1);
        assertThat(pv.get("invalidRecords").asInt()).isEqualTo(1);
        assertThat(pv.get("duplicateRecords").asInt()).isEqualTo(1);
        assertThat(pv.get("errorReportCsv").asText()).contains("Mixed Doubles requires one MALE and one FEMALE");

        MvcResult commitRes = mockMvc.perform(multipart("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/registrations/import/commit")
                        .file(csvFile)
                        .param("categoryId", xdCatId)
                        .cookie(org.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode cm = objectMapper.readTree(commitRes.getResponse().getContentAsString());
        assertThat(cm.get("importedRecords").asInt()).isEqualTo(1);
        assertThat(cm.get("skippedRecords").asInt()).isEqualTo(2);

        // 5. Draw Readiness check flags incomplete doubles and shows 2 eligible pairs (regId + Valid Pair A)
        mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories/" + xdCatId + "/draws/readiness")
                        .cookie(org.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.approvedEligible").value(2))
                .andExpect(jsonPath("$.incompleteDoublesCount").value(1));

        // Generate & Publish Draw -> Edit team blocked (409) after publication
        MvcResult drawRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories/" + xdCatId + "/draws/generate")
                        .cookie(org.cookie()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"format\":\"KNOCKOUT\",\"randomSeed\":99}"))
                .andExpect(status().isOk())
                .andReturn();
        String matchId = objectMapper.readTree(drawRes.getResponse().getContentAsString()).get("matches").get(0).get("id").asText();

        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories/" + xdCatId + "/draws/publish")
                        .cookie(org.cookie()).with(csrf()))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/registrations/" + regId + "/team")
                        .cookie(org.cookie()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"playerId":"%s","partnerPlayerId":"%s","teamName":"Blocked After Publish"}
                                """.formatted(m1, f1)))
                .andExpect(status().isConflict());

        // 6. Download Draw PDF (Category + Complete Tournament A3) -> valid %PDF bytes
        byte[] catDrawPdf = mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories/" + xdCatId + "/draws/pdf?pageSize=A4")
                        .cookie(org.cookie()))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(new String(catDrawPdf, 0, 5, StandardCharsets.US_ASCII)).isEqualTo("%PDF-");

        byte[] fullDrawPdf = mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/draws/pdf?pageSize=A3")
                        .cookie(org.cookie()))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(new String(fullDrawPdf, 0, 5, StandardCharsets.US_ASCII)).isEqualTo("%PDF-");

        // 7. Download Blank Score Sheet PDF before match starts -> valid %PDF bytes
        byte[] blankSheetPdf = mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/scoring/matches/" + matchId + "/scoresheet.pdf?mode=BLANK")
                        .cookie(org.cookie()))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(new String(blankSheetPdf, 0, 5, StandardCharsets.US_ASCII)).isEqualTo("%PDF-");

        // Start match, score a point, check Completed/Live Score Sheet PDF & Public Live Link (read-only + games array + no PII)
        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/scoring/matches/" + matchId + "/start")
                        .cookie(org.cookie()).with(csrf()))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/scoring/matches/" + matchId + "/commands")
                        .cookie(org.cookie()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clientEventId\":\"" + java.util.UUID.randomUUID() + "\",\"expectedVersion\":0,\"commandType\":\"POINT\",\"side\":1}"))
                .andExpect(status().isOk());

        byte[] liveSheetPdf = mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/scoring/matches/" + matchId + "/scoresheet.pdf?mode=COMPLETED")
                        .cookie(org.cookie()))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(new String(liveSheetPdf, 0, 5, StandardCharsets.US_ASCII)).isEqualTo("%PDF-");

        // Publish tournament & create public live scoring link
        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(org.cookie()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"PUBLISHED\"}"))
                .andExpect(status().isOk());
        MvcResult linkRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/public-links/LIVE_SCORING/ensure")
                        .cookie(org.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andReturn();
        String liveToken = objectMapper.readTree(linkRes.getResponse().getContentAsString()).get("token").asText();

        MvcResult pubLiveRes = mockMvc.perform(get("/api/v1/public/links/live-scoring/" + liveToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessible").value(true))
                .andExpect(jsonPath("$.liveMatches[0].doubles").value(true))
                .andExpect(jsonPath("$.liveMatches[0].games[0].side1Points").value(1))
                .andReturn();
        String bodyStr = pubLiveRes.getResponse().getContentAsString();
        assertThat(bodyStr).doesNotContain("rohan.m@ma.test").doesNotContain("+919826000010");
        assertThat(slug).isNotBlank();
    }

    private OrgActor registerOrg(String email, String name) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register-organization")
                        .with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizationName":"%s","administratorName":"Master QA","email":"%s",
                                  "password":"StrongPassword#99","country":"India","phone":"+91 9826000099","acceptTerms":true
                                }""".formatted(name, email)))
                .andExpect(status().isCreated()).andReturn();
        MockCookie cookie = new MockCookie("TOS_SESSION", res.getResponse().getCookie("TOS_SESSION").getValue());
        String orgId = objectMapper.readTree(res.getResponse().getContentAsString()).get("activeOrganization").get("id").asText();
        return new OrgActor(orgId, cookie);
    }

    private String createPlayer(OrgActor org, String fullName, String email, String gender) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/players")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", fullName,
                                "email", email,
                                "phone", "+919826000098",
                                "gender", gender
                        ))))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText();
    }
}
