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

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
class ResultsAndCertificatesIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void enforcesFinalizationLockPdfQrGenerationRevocationAndPublicVerify() throws Exception {
        var s = registerOrg("cert-owner@shuttle.test", "Podium Awards Club");
        String tid = createTournament(s);
        String cat = createCategory(s, tid);
        for (int i = 1; i <= 2; i++) {
            String pid = createPlayer(s, "Finalist " + i, "987654321" + i);
            register(s, tid, cat, pid);
        }
        JsonNode draw = generateDraw(s, tid, cat);
        String matchId = draw.get("matches").get(0).get("id").asText();

        // Advance Final winner
        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/categories/" + cat + "/draws/matches/" + matchId + "/advance")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"winnerSlot\":1,\"scoreSummary\":\"21-15, 21-18\"}"))
                .andExpect(status().isOk());

        // Finalize results -> locks category
        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/results/categories/" + cat + "/finalize")
                        .cookie(s.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categories[0].locked").value(true));

        // Recomputing locked category fails with 409 Conflict
        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/results/categories/" + cat + "/recompute")
                        .cookie(s.cookie()).with(csrf()))
                .andExpect(status().isConflict());

        // Audit-unfinalize requires explicit reason -> succeeds & unlocks
        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/results/categories/" + cat + "/unfinalize")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Referee score correction\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categories[0].locked").value(false));

        // Bulk issue podium certificates
        MvcResult issueRes = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/certificates/issue")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"scope\":\"PODIUM\"}"))
                .andExpect(status().isOk()).andReturn();
        JsonNode ws = objectMapper.readTree(issueRes.getResponse().getContentAsString());
        assertThat(ws.get("totalIssued").asInt()).isEqualTo(2);
        String certId = ws.get("certificates").get(0).get("id").asText();
        String code = ws.get("certificates").get(0).get("verificationCode").asText();
        assertThat(ws.get("certificates").get(0).get("whatsappDigits").asText()).startsWith("91987654321");
        assertThat(ws.get("certificates").get(0).get("shareStatus").asText()).isEqualTo("NOT_SHARED");

        // Record WhatsApp link opened -> WHATSAPP_OPENED, then confirmed -> SHARED
        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/certificates/" + certId + "/share")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"action\":\"OPENED\",\"channel\":\"WHATSAPP_LINK\",\"phone\":\"9876543211\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.certificates[0].shareStatus").value("WHATSAPP_OPENED"));

        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/certificates/" + certId + "/share")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"action\":\"CONFIRMED\",\"channel\":\"WHATSAPP_LINK\",\"phone\":\"9876543211\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.certificates[0].shareStatus").value("SHARED"))
                .andExpect(jsonPath("$.certificates[0].shareCount").value(1));

        // Download real PDFBox + ZXing PDF -> starts with %PDF-
        MvcResult pdfRes = mockMvc.perform(get("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/certificates/" + certId + "/pdf")
                        .cookie(s.cookie()))
                .andExpect(status().isOk()).andReturn();
        byte[] pdfBytes = pdfRes.getResponse().getContentAsByteArray();
        assertThat(new String(pdfBytes, 0, 5, StandardCharsets.US_ASCII)).isEqualTo("%PDF-");

        // Unauthenticated public PDF endpoint also returns %PDF- while ISSUED
        MvcResult publicPdfRes = mockMvc.perform(get("/api/v1/public/certificates/verify/" + code + "/pdf"))
                .andExpect(status().isOk()).andReturn();
        assertThat(new String(publicPdfRes.getResponse().getContentAsByteArray(), 0, 5, StandardCharsets.US_ASCII)).isEqualTo("%PDF-");

        // Public verification endpoint shows valid=true before revocation
        mockMvc.perform(get("/api/v1/public/certificates/verify/" + code))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(true))
                .andExpect(jsonPath("$.verificationCode").value(code));

        // Revoke certificate -> public verify shows valid=false, public PDF returns 409 Conflict, and share rejects 400
        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/certificates/" + certId + "/revoke")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Duplicate test issuance\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/public/certificates/verify/" + code))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(false))
                .andExpect(jsonPath("$.status").value("REVOKED"));

        mockMvc.perform(get("/api/v1/public/certificates/verify/" + code + "/pdf"))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/certificates/" + certId + "/share")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"action\":\"CONFIRMED\"}"))
                .andExpect(status().isBadRequest());
    }

    private record Session(MockCookie cookie, String orgId) {}

    private Session registerOrg(String email, String orgName) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/auth/register-organization").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizationName":"%s","administratorName":"Awards Admin","email":"%s",
                                  "password":"StrongPassword#99","country":"India","phone":"+91 9876543210","acceptTerms":true
                                }""".formatted(orgName, email)))
                .andExpect(status().isCreated()).andReturn();
        return new Session(new MockCookie("TOS_SESSION", r.getResponse().getCookie("TOS_SESSION").getValue()),
                objectMapper.readTree(r.getResponse().getContentAsString()).get("activeOrganization").get("id").asText());
    }

    private String createTournament(Session s) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Awards Cup\",\"level\":\"DISTRICT\",\"venueName\":\"Arena\",\"startDate\":\"2026-12-10\",\"endDate\":\"2026-12-12\"}"))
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

    private String createPlayer(Session s, String name, String phone) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/players")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"" + name + "\",\"phone\":\"" + phone + "\",\"gender\":\"MALE\"}"))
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
