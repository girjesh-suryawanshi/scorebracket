package com.tournamentos;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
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

import java.io.ByteArrayInputStream;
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
class AnalyticsAndReportingIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void reconcilesAnalyticsSanitizesCsvAndXlsxFormulasGeneratesPdfAndBlocksCrossTenantDownload() throws Exception {
        var orgA = registerOrg("rep-a@shuttle.test", "Report Org A");
        var orgB = registerOrg("rep-b@shuttle.test", "Report Org B");

        // Create player with formula-like clubName in Org A to verify CSV/XLSX formula escaping!
        mockMvc.perform(post("/api/v1/organizations/" + orgA.orgId() + "/players")
                        .cookie(orgA.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Formula Safe Player\",\"clubName\":\"=HYPERLINK(\\\"http://evil\\\")\",\"gender\":\"MALE\"}"))
                .andExpect(status().isCreated());

        // Check analytics real count reconciliation
        mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/analytics").cookie(orgA.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalTournaments").value(0));

        // Enqueue non-blocking CSV, XLSX & PDF player list reports
        String csvJobId = enqueueAndAwait(orgA, "PLAYER_LIST", "CSV");
        String xlsxJobId = enqueueAndAwait(orgA, "PLAYER_LIST", "XLSX");
        String pdfJobId = enqueueAndAwait(orgA, "PLAYER_LIST", "PDF");

        // Verify CSV escapes '=HYPERLINK' with leading single quote
        byte[] csvBytes = mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/reports/" + csvJobId + "/download")
                        .cookie(orgA.cookie()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        String csvText = new String(csvBytes, StandardCharsets.UTF_8);
        assertThat(csvText).contains("'=HYPERLINK");

        // Verify XLSX parses via Apache POI cleanly with prefixed '=
        byte[] xlsxBytes = mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/reports/" + xlsxJobId + "/download")
                        .cookie(orgA.cookie()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(xlsxBytes))) {
            assertThat(wb.getSheetAt(0).getRow(1).getCell(3).getStringCellValue()).startsWith("'=");
        }

        // Verify PDF starts with %PDF-
        byte[] pdfBytes = mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/reports/" + pdfJobId + "/download")
                        .cookie(orgA.cookie()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        assertThat(new String(pdfBytes, 0, 5, StandardCharsets.US_ASCII)).isEqualTo("%PDF-");

        // Cross-tenant security check: Org B gets 403/404 on Org A's report job & download
        mockMvc.perform(get("/api/v1/organizations/" + orgA.orgId() + "/reports/" + csvJobId + "/download")
                        .cookie(orgB.cookie()))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/organizations/" + orgB.orgId() + "/reports/" + csvJobId + "/download")
                        .cookie(orgB.cookie()))
                .andExpect(status().isNotFound());
    }

    private String enqueueAndAwait(Session s, String type, String fmt) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/reports")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reportType\":\"" + type + "\",\"format\":\"" + fmt + "\"}"))
                .andExpect(status().isAccepted()).andReturn();
        String jobId = objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();

        for (int i = 0; i < 40; i++) {
            MvcResult stRes = mockMvc.perform(get("/api/v1/organizations/" + s.orgId() + "/reports/" + jobId)
                            .cookie(s.cookie()))
                    .andExpect(status().isOk()).andReturn();
            JsonNode j = objectMapper.readTree(stRes.getResponse().getContentAsString());
            if ("COMPLETED".equals(j.get("status").asText())) return jobId;
            Thread.sleep(100);
        }
        throw new AssertionError("Report job did not complete in time: " + jobId);
    }

    private record Session(MockCookie cookie, String orgId) {}

    private Session registerOrg(String email, String orgName) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/auth/register-organization").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizationName":"%s","administratorName":"Analyst Admin","email":"%s",
                                  "password":"StrongPassword#99","country":"India","phone":"+91 9876543210","acceptTerms":true
                                }""".formatted(orgName, email)))
                .andExpect(status().isCreated()).andReturn();
        return new Session(new MockCookie("TOS_SESSION", r.getResponse().getCookie("TOS_SESSION").getValue()),
                objectMapper.readTree(r.getResponse().getContentAsString()).get("activeOrganization").get("id").asText());
    }
}
