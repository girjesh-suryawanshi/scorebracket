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

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
class UiModernizationAndCertificatesIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private record OrgActor(String orgId, MockCookie cookie) {}

    @Test
    void verifiesPublicDiscoveryDashboardInsightsAndMultiTemplateCertificatesPdfZip() throws Exception {
        OrgActor org = registerOrg("modqa@matcharena.test", "MatchArena QA Club");

        // Create Public & Private Tournaments
        MvcResult pubRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Public Discovery Cup 2026",
                                  "level": "STATE",
                                  "tournamentType": "OPEN",
                                  "venueName": "MatchArena Indoor Arena",
                                  "city": "Pune",
                                  "startDate": "2026-12-26",
                                  "endDate": "2026-12-28",
                                  "isPublic": true
                                }
                                """))
                .andExpect(status().isCreated()).andReturn();
        String pubTid = objectMapper.readTree(pubRes.getResponse().getContentAsString()).get("id").asText();
        String pubSlug = objectMapper.readTree(pubRes.getResponse().getContentAsString()).get("slug").asText();

        MvcResult privRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Private Draft Cup",
                                  "level": "CLUB",
                                  "tournamentType": "OPEN",
                                  "venueName": "Hidden Hall",
                                  "city": "Pune",
                                  "startDate": "2026-12-29",
                                  "endDate": "2026-12-30",
                                  "isPublic": false
                                }
                                """))
                .andExpect(status().isCreated()).andReturn();
        String privSlug = objectMapper.readTree(privRes.getResponse().getContentAsString()).get("slug").asText();

        MvcResult catRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + pubTid + "/categories")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Men's Singles",
                                  "discipline": "MS",
                                  "matchFormat": "SINGLES",
                                  "gender": "MALE",
                                  "ageGroup": "OPEN",
                                  "maxEntries": 16,
                                  "entryFeeMinor": 0
                                }
                                """))
                .andExpect(status().isCreated()).andReturn();
        String catId = objectMapper.readTree(catRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + pubTid + "/transition")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"PUBLISHED\"}")).andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + pubTid + "/transition")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"REGISTRATION_OPEN\"}")).andExpect(status().isOk());

        MvcResult pRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/players")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Aarav Mehta",
                                  "email": "aarav.qa@matcharena.test",
                                  "phone": "+919800002001",
                                  "gender": "MALE",
                                  "dateOfBirth": "1998-03-12"
                                }
                                """))
                .andExpect(status().isCreated()).andReturn();
        String pId = objectMapper.readTree(pRes.getResponse().getContentAsString()).get("id").asText();

        MvcResult regRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + pubTid + "/registrations")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId": "%s",
                                  "playerId": "%s",
                                  "approved": true
                                }
                                """.formatted(catId, pId)))
                .andExpect(status().isCreated()).andReturn();
        String regId = objectMapper.readTree(regRes.getResponse().getContentAsString()).get("id").asText();

        // 1. Public discovery API returns Public Discovery Cup with counts & excludes Private Draft Cup
        MvcResult listRes = mockMvc.perform(get("/api/v1/public/tournaments").param("q", "Discovery"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.slug=='" + pubSlug + "')].sportCode").value("BADMINTON"))
                .andExpect(jsonPath("$[?(@.slug=='" + pubSlug + "')].registrationOpen").value(true))
                .andExpect(jsonPath("$[?(@.slug=='" + pubSlug + "')].registeredCount").value(1))
                .andReturn();
        assertThat(listRes.getResponse().getContentAsString()).doesNotContain(privSlug);

        // 2. Organizer Dashboard API returns live insights & guided tournament workflow
        mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/dashboard").cookie(org.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.insights.upcomingTournaments").isNumber())
                .andExpect(jsonPath("$.tournaments[0].id").value(pubTid))
                .andExpect(jsonPath("$.tournaments[0].completionPercent").isNumber())
                .andExpect(jsonPath("$.tournaments[0].nextActionLabel").isNotEmpty());

        // 3. Certificates: presets, PNG asset upload, portrait template save, selective issue, PDF, ZIP & public verify
        mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/tournaments/" + pubTid + "/certificates/presets")
                        .cookie(org.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.templateType=='WINNER')]").exists())
                .andExpect(jsonPath("$[?(@.templateType=='RUNNER_UP')]").exists())
                .andExpect(jsonPath("$[?(@.templateType=='PARTICIPATION')]").exists());

        byte[] minimalPng = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00};
        MockMultipartFile file = new MockMultipartFile("file", "logo.png", "image/png", minimalPng);
        MvcResult assetRes = mockMvc.perform(
                        multipart("/api/v1/organizations/" + org.orgId() + "/tournaments/" + pubTid + "/certificates/assets")
                                .file(file).param("kind", "ORG_LOGO")
                                .cookie(org.cookie()).with(csrf()))
                .andExpect(status().isOk()).andReturn();
        String assetId = objectMapper.readTree(assetRes.getResponse().getContentAsString()).get("assetId").asText();

        MvcResult tplRes = mockMvc.perform(
                        post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + pubTid + "/certificates/templates")
                                .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                        {
                                          "name": "Custom Gold Portrait",
                                          "templateType": "WINNER",
                                          "presetKey": "PREMIUM_GOLD",
                                          "orientation": "PORTRAIT",
                                          "fontFamily": "TIMES",
                                          "fontSizeScale": "LARGE",
                                          "textAlignment": "CENTER",
                                          "titleText": "Champion of {{TOURNAMENT_NAME}}",
                                          "subtitleText": "Awarded to {{PLAYER_NAME}} for {{ACHIEVEMENT}}",
                                          "primaryColor": "#14243A",
                                          "accentColor": "#D97706",
                                          "showQr": true,
                                          "includePlayerPhoto": true,
                                          "orgLogoAssetId": "%s",
                                          "directorLabel": "Tournament Director",
                                          "refereeLabel": "Chief Referee"
                                        }
                                        """.formatted(assetId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orientation").value("PORTRAIT"))
                .andReturn();
        String tplId = objectMapper.readTree(tplRes.getResponse().getContentAsString()).get("id").asText();

        MvcResult issueRes = mockMvc.perform(
                        post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + pubTid + "/certificates/issue")
                                .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                        {
                                          "scope": "SELECTED",
                                          "templateId": "%s",
                                          "categoryId": "%s",
                                          "certificateType": "WINNER",
                                          "registrationIds": ["%s"]
                                        }
                                        """.formatted(tplId, catId, regId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalIssued").value(1))
                .andReturn();
        JsonNode certNode = objectMapper.readTree(issueRes.getResponse().getContentAsString()).get("certificates").get(0);
        String certId = certNode.get("id").asText();
        String certCode = certNode.get("verificationCode").asText();

        MvcResult pdfRes = mockMvc.perform(
                        get("/api/v1/organizations/" + org.orgId() + "/tournaments/" + pubTid + "/certificates/" + certId + "/pdf")
                                .cookie(org.cookie()))
                .andExpect(status().isOk()).andReturn();
        byte[] pdfBytes = pdfRes.getResponse().getContentAsByteArray();
        assertThat(new String(pdfBytes, 0, 5, StandardCharsets.US_ASCII)).isEqualTo("%PDF-");

        MvcResult zipRes = mockMvc.perform(
                        get("/api/v1/organizations/" + org.orgId() + "/tournaments/" + pubTid + "/certificates/download-zip")
                                .cookie(org.cookie()))
                .andExpect(status().isOk()).andReturn();
        byte[] zipBytes = zipRes.getResponse().getContentAsByteArray();
        assertThat(zipBytes.length).isGreaterThan(50);
        assertThat(zipBytes[0]).isEqualTo((byte) 'P');
        assertThat(zipBytes[1]).isEqualTo((byte) 'K');

        mockMvc.perform(get("/api/v1/public/certificates/verify/" + certCode))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(true));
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
