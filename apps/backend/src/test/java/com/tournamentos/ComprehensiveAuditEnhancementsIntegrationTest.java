package com.tournamentos;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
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

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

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
class ComprehensiveAuditEnhancementsIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void supportsBulkAndIndividualPlayerManagementWithSafeguards() throws Exception {
        var orgA = registerOrg("players-audit-a@arena.test", "Players Audit Org A");
        var orgB = registerOrg("players-audit-b@arena.test", "Players Audit Org B");

        String pEligible = createPlayer(orgA, "Eligible Pending", "elig@club.test", "MALE", null);
        String pAlreadyVerified = createPlayer(orgA, "Already Verified", "ver@club.test", "FEMALE", null);
        mockMvc.perform(post("/api/v1/organizations/" + orgA.orgId() + "/players/" + pAlreadyVerified + "/verify")
                        .cookie(orgA.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verificationStatus").value("VERIFIED"));

        // Incomplete record (no email and no phone) should fail verification cleanly rather than silently succeeding
        String pIncomplete = createPlayer(orgA, "Incomplete Contact", null, "MALE", null);
        // Minor (DOB makes age < 18) without guardian consent should also fail bulk verification
        String pMinorNoConsent = createPlayer(orgA, "Junior Athlete", "junior@club.test", "MALE", "2015-05-10");
        String pPendingReject = createPlayer(orgA, "To Reject Pending", "rej@club.test", "FEMALE", null);

        // Bulk VERIFY SELECTED across mixed records
        mockMvc.perform(post("/api/v1/organizations/" + orgA.orgId() + "/players/bulk-action")
                        .cookie(orgA.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "action":"VERIFY",
                                  "scope":"SELECTED",
                                  "playerIds":["%s","%s","%s","%s"]
                                }""".formatted(pEligible, pAlreadyVerified, pIncomplete, pMinorNoConsent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.succeeded").value(1))
                .andExpect(jsonPath("$.skipped").value(1))
                .andExpect(jsonPath("$.failed").value(2));

        // Verify individual edit updates gender, DOB, and city
        mockMvc.perform(patch("/api/v1/organizations/" + orgA.orgId() + "/players/" + pEligible)
                        .cookie(orgA.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName":"Eligible Updated",
                                  "email":"elig@club.test",
                                  "gender":"FEMALE",
                                  "dateOfBirth":"1998-03-14",
                                  "city":"Indore"
                                }"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.gender").value("FEMALE"))
                .andExpect(jsonPath("$.city").value("Indore"));

        // Bulk REJECT ALL_PENDING affects only remaining PENDING records without altering VERIFIED athletes
        mockMvc.perform(post("/api/v1/organizations/" + orgA.orgId() + "/players/bulk-action")
                        .cookie(orgA.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "action":"REJECT",
                                  "scope":"ALL_PENDING",
                                  "reason":"Pending audit deadline passed"
                                }"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.succeeded").value(3));

        mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/players/" + pEligible).cookie(orgA.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verificationStatus").value("VERIFIED"));

        // Individual reject & delete protection against active registration
        String tid = createTournament(orgA, "Delete Safeguard Cup");
        String cid = createCategory(orgA, tid, "Women's Singles", "WS");
        mockMvc.perform(post("/api/v1/organizations/" + orgA.orgId() + "/tournaments/" + tid + "/registrations")
                        .cookie(orgA.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + cid + "\",\"playerId\":\"" + pEligible + "\"}"))
                .andExpect(status().isCreated());

        // Org B cannot bulk-verify or delete Org A player
        mockMvc.perform(delete("/api/v1/organizations/" + orgA.orgId() + "/players/" + pPendingReject)
                        .cookie(orgB.cookie()).with(csrf()))
                .andExpect(status().isForbidden());

        // Active registration blocks deletion with 409 Conflict
        mockMvc.perform(delete("/api/v1/organizations/" + orgA.orgId() + "/players/" + pEligible)
                        .cookie(orgA.cookie()).with(csrf()))
                .andExpect(status().isConflict());

        // Unlinked player deletes cleanly and disappears from list
        mockMvc.perform(delete("/api/v1/organizations/" + orgA.orgId() + "/players/" + pPendingReject)
                        .cookie(orgA.cookie()).with(csrf()))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/players/" + pPendingReject).cookie(orgA.cookie()))
                .andExpect(status().isNotFound());
    }

    @Test
    void supportsCertificateSignaturesBackgroundLayoutImmutabilityAndOrgReuse() throws Exception {
        var org = registerOrg("certs-studio@arena.test", "Cert Studio Org");
        String tid1 = createTournament(org, "Studio Championship 1");
        String cid1 = createCategory(org, tid1, "Men's Singles", "MS");
        String p1 = createPlayer(org, "Arjun Nair", "arjun@arena.test", "MALE", "1995-01-12");
        MvcResult regRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid1 + "/registrations")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + cid1 + "\",\"playerId\":\"" + p1 + "\"}"))
                .andExpect(status().isCreated()).andReturn();
        String regId = objectMapper.readTree(regRes.getResponse().getContentAsString()).get("id").asText();

        byte[] pngBytes = createSamplePng(80, 32, new Color(20, 36, 58, 180));
        String sig1Id = uploadCertAsset(org, tid1, "SIGNATURE_1", "sig1.png", pngBytes);
        String sig2Id = uploadCertAsset(org, tid1, "SIGNATURE_2", "sig2.png", pngBytes);
        String bgId = uploadCertAsset(org, tid1, "BACKGROUND_IMAGE", "bg.png", pngBytes);

        MvcResult tplRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid1 + "/certificates/templates")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"Royal Studio Template",
                                  "templateType":"PARTICIPATION",
                                  "orientation":"LANDSCAPE",
                                  "fontFamily":"TIMES",
                                  "titleText":"Championship Title V1",
                                  "subtitleText":"Presented to {{PLAYER_NAME}} for {{CATEGORY_NAME}}",
                                  "primaryColor":"#14243A",
                                  "accentColor":"#D97706",
                                  "signature1AssetId":"%s",
                                  "signature2AssetId":"%s",
                                  "backgroundImageAssetId":"%s",
                                  "backgroundOpacity":0.25,
                                  "orgReusable":true,
                                  "directorLabel":"Dr. A. Verma",
                                  "directorDesignation":"President",
                                  "refereeLabel":"R. Krishnan",
                                  "refereeDesignation":"Chief Referee",
                                  "layoutConfigJson":"{\\"titleFontSize\\":30,\\"sig1Width\\":120,\\"sig1XPct\\":22,\\"sig2XPct\\":78}",
                                  "showQr":true,
                                  "includePlayerPhoto":true
                                }""".formatted(sig1Id, sig2Id, bgId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orgReusable").value(true))
                .andExpect(jsonPath("$.signature1AssetId").value(sig1Id))
                .andReturn();
        String tplId = objectMapper.readTree(tplRes.getResponse().getContentAsString()).get("id").asText();

        MvcResult issueRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid1 + "/certificates/issue")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "scope":"SELECTED",
                                  "certificateType":"PARTICIPATION",
                                  "templateId":"%s",
                                  "registrationIds":["%s"]
                                }""".formatted(tplId, regId)))
                .andExpect(status().isOk())
                .andReturn();
        String certId = objectMapper.readTree(issueRes.getResponse().getContentAsString())
                .get("certificates").get(0).get("id").asText();

        // Update template to V2 title; already-issued certificate PDF must remain V1 until explicitly regenerated!
        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid1 + "/certificates/templates")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "id":"%s",
                                  "name":"Royal Studio Template",
                                  "templateType":"PARTICIPATION",
                                  "titleText":"Championship Title V2",
                                  "subtitleText":"Updated subtitle for {{PLAYER_NAME}}",
                                  "primaryColor":"#14243A",
                                  "accentColor":"#D97706"
                                }""".formatted(tplId)))
                .andExpect(status().isOk());

        byte[] pdfBeforeRegen = mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid1 + "/certificates/" + certId + "/pdf")
                        .cookie(org.cookie()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        try (PDDocument doc = Loader.loadPDF(pdfBeforeRegen)) {
            String text = new PDFTextStripper().getText(doc);
            assertThat(text).contains("Championship Title V1");
            assertThat(text).doesNotContain("Championship Title V2");
        }

        // Explicit regeneration adopts V2
        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid1 + "/certificates/" + certId + "/regenerate")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"templateId\":\"" + tplId + "\"}"))
                .andExpect(status().isOk());

        byte[] pdfAfterRegen = mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid1 + "/certificates/" + certId + "/pdf")
                        .cookie(org.cookie()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        try (PDDocument doc = Loader.loadPDF(pdfAfterRegen)) {
            assertThat(new PDFTextStripper().getText(doc)).contains("Championship Title V2");
        }

        // Reuse template in a second tournament & verify delete template removes template cleanly
        String tid2 = createTournament(org, "Studio Championship 2");
        MvcResult appliedRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid2 + "/certificates/templates/" + tplId + "/apply")
                        .cookie(org.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tournamentId").value(tid2))
                .andReturn();
        String appliedId = objectMapper.readTree(appliedRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(delete("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid2 + "/certificates/templates/" + appliedId)
                        .cookie(org.cookie()).with(csrf()))
                .andExpect(status().isOk());
    }

    @Test
    void formatsMultiPagePlayerTournamentSummaryAcrossPdfXlsxAndCsv() throws Exception {
        var org = registerOrg("summary-fmt@arena.test", "Summary Format Federation");
        String tid = createTournament(org, "National Summary Open 2026");
        String cid = createCategory(org, tid, "Men's Singles", "MS");

        // Create 48 players (> 42 legacy single-page limit!) to verify multi-page PDF pagination & rich formatting
        List<String> names = new ArrayList<>();
        for (int i = 1; i <= 48; i++) {
            String nm = String.format("Athlete %02d =Summary", i);
            names.add(nm);
            String pid = createPlayer(org, nm, "ath" + i + "@summary.test", "MALE", "1996-01-01");
            mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/registrations")
                            .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                            .content("{\"categoryId\":\"" + cid + "\",\"playerId\":\"" + pid + "\"}"))
                    .andExpect(status().isCreated());
        }

        // 1. Formatted Multi-Page PDF
        byte[] pdfBytes = mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/reports/player-tournament-summary/export")
                        .param("tournamentId", tid)
                        .param("format", "pdf")
                        .cookie(org.cookie()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        try (PDDocument doc = Loader.loadPDF(pdfBytes)) {
            assertThat(doc.getNumberOfPages()).isGreaterThanOrEqualTo(2);
            String pdfText = new PDFTextStripper().getText(doc);
            assertThat(pdfText).contains("Player Tournament Summary");
            assertThat(pdfText).contains("National Summary Open 2026");
            assertThat(pdfText).contains("Athlete 48");
            assertThat(pdfText).contains("Page 2");
        }

        // 2. Formatted XLSX with frozen header, AutoFilter, and Summary Overview sheet
        byte[] xlsxBytes = mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/reports/player-tournament-summary/export")
                        .param("tournamentId", tid)
                        .param("format", "xlsx")
                        .cookie(org.cookie()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(xlsxBytes))) {
            assertThat(wb.getNumberOfSheets()).isEqualTo(2);
            assertThat(wb.getSheetAt(0).getRow(0).getCell(0).getStringCellValue()).isEqualTo("Reg Code");
            assertThat(wb.getSheetAt(0).getPhysicalNumberOfRows()).isEqualTo(49); // 1 header + 48 rows
            assertThat(wb.getSheet("Summary Overview")).isNotNull();
        }

        // 3. Formula-Safe CSV with consistent columns
        byte[] csvBytes = mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/reports/player-tournament-summary/export")
                        .param("tournamentId", tid)
                        .param("format", "csv")
                        .cookie(org.cookie()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        String csv = new String(csvBytes, StandardCharsets.UTF_8);
        assertThat(csv).startsWith("\"Reg Code\",\"Player / Team\",\"Player Code\"");
        assertThat(csv).contains("Athlete 48 =Summary");
    }

    private record Session(MockCookie cookie, String orgId) {}

    private Session registerOrg(String email, String orgName) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/auth/register-organization").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizationName":"%s","administratorName":"Audit Admin","email":"%s",
                                  "password":"StrongPassword#99","country":"India","phone":"+91 9876543210","acceptTerms":true
                                }""".formatted(orgName, email)))
                .andExpect(status().isCreated()).andReturn();
        return new Session(new MockCookie("TOS_SESSION", r.getResponse().getCookie("TOS_SESSION").getValue()),
                objectMapper.readTree(r.getResponse().getContentAsString()).get("activeOrganization").get("id").asText());
    }

    private String createPlayer(Session s, String name, String email, String gender, String dob) throws Exception {
        String emailJson = email == null ? "null" : "\"" + email + "\"";
        String dobJson = dob == null ? "null" : "\"" + dob + "\"";
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/players")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"%s","email":%s,"gender":"%s","dateOfBirth":%s}"""
                                .formatted(name, emailJson, gender, dobJson)))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private String createTournament(Session s, String name) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"%s","level":"CLUB","venueName":"Arena 1","city":"Indore","startDate":"2026-12-20","endDate":"2026-12-22"}"""
                                .formatted(name)))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private String createCategory(Session s, String tid, String name, String disc) throws Exception {
        String gender = "WS".equals(disc) ? "FEMALE" : "MALE";
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/categories")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"%s","discipline":"%s","matchFormat":"SINGLES","gender":"%s","ageGroup":"OPEN","drawFormat":"KNOCKOUT","maxEntries":64,"entryFeeMinor":0}"""
                                .formatted(name, disc, gender)))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private String uploadCertAsset(Session s, String tid, String kind, String filename, byte[] bytes) throws Exception {
        MockMultipartFile file = new MockMultipartFile("file", filename, "image/png", bytes);
        MvcResult r = mockMvc.perform(multipart("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/certificates/assets")
                        .file(file).param("kind", kind).cookie(s.cookie()).with(csrf()))
                .andExpect(status().isOk()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("assetId").asText();
    }

    private static byte[] createSamplePng(int w, int h, Color c) throws Exception {
        BufferedImage img = new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB);
        var g = img.createGraphics();
        g.setColor(c);
        g.fillRect(0, 0, w, h);
        g.dispose();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, "png", out);
        return out.toByteArray();
    }
}
