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

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
class DynamicFormsAndPublicLinksIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void endToEndDynamicCategoriesFormBuilderPublicLinksQrAndLiveScoring() throws Exception {
        var session = registerOrg("dynamic-admin@matcharena.test", "Corporate Badminton League");

        // 1. Create tournament with custom tournament fields & duplicate rule
        MvcResult tRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"Corporate Inter-Dept Cup",
                                  "level":"CORPORATE",
                                  "venueName":"BKC Indoor Complex",
                                  "city":"Mumbai",
                                  "startDate":"2026-12-22",
                                  "endDate":"2026-12-24",
                                  "duplicateRule":"EMAIL_CATEGORY",
                                  "customFieldsJson":"[{\\"key\\":\\"hr_approval\\",\\"label\\":\\"HR Approval Required\\",\\"type\\":\\"CHECKBOX\\",\\"required\\":true}]"
                                }"""))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.duplicateRule").value("EMAIL_CATEGORY"))
                .andReturn();
        String tid = objectMapper.readTree(tRes.getResponse().getContentAsString()).get("id").asText();

        // 2. Create organization-specific category with subcategory, eligibility rules, and custom fields
        MvcResult cRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"Employee Singles (Engineering)",
                                  "discipline":"EMP_SINGLES",
                                  "matchFormat":"SINGLES",
                                  "gender":"OPEN",
                                  "ageGroup":"OPEN",
                                  "subcategory":"Engineering Division",
                                  "eligibilityRulesJson":"{\\"minAge\\":18,\\"allowedGenders\\":[\\"MALE\\",\\"FEMALE\\",\\"OPEN\\"]}",
                                  "customFieldsJson":"[{\\"key\\":\\"band\\",\\"label\\":\\"Grade Band\\",\\"type\\":\\"DROPDOWN\\",\\"options\\":[\\"L4\\",\\"L5\\",\\"L6\\"]}]",
                                  "drawFormat":"KNOCKOUT",
                                  "maxEntries":16,
                                  "entryFeeMinor":0
                                }"""))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.subcategory").value("Engineering Division"))
                .andReturn();
        String cid = objectMapper.readTree(cRes.getResponse().getContentAsString()).get("id").asText();

        // 3. Configure dynamic registration form builder across multiple field types & reorder
        MvcResult f1 = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/form-fields")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fieldKey":"employee_id",
                                  "label":"Employee Number",
                                  "fieldType":"TEXT",
                                  "required":true,
                                  "validationJson":"{\\"minLength\\":3,\\"maxLength\\":16,\\"pattern\\":\\"^EMP-[0-9]+$\\",\\"patternMessage\\":\\"Use EMP-123 format\\"}"
                                }"""))
                .andExpect(status().isCreated()).andReturn();
        String f1Id = objectMapper.readTree(f1.getResponse().getContentAsString()).get("id").asText();

        MvcResult f2 = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/form-fields")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fieldKey":"department",
                                  "label":"Department Name",
                                  "fieldType":"DROPDOWN",
                                  "required":true,
                                  "optionsJson":"[\\"Engineering\\",\\"Product\\",\\"Finance\\"]"
                                }"""))
                .andExpect(status().isCreated()).andReturn();
        String f2Id = objectMapper.readTree(f2.getResponse().getContentAsString()).get("id").asText();

        MvcResult f3 = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/form-fields")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fieldKey":"player_photo",
                                  "label":"Employee ID Photo",
                                  "fieldType":"FILE",
                                  "required":true
                                }"""))
                .andExpect(status().isCreated()).andReturn();
        String f3Id = objectMapper.readTree(f3.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(put("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/form-fields/reorder")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("fieldIds", List.of(f2Id, f1Id, f3Id)))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].fieldKey").value("department"))
                .andExpect(jsonPath("$[1].fieldKey").value("employee_id"));

        // 4. Transition PUBLISHED -> REGISTRATION_OPEN (must auto-generate public registration token!)
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"PUBLISHED\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"REGISTRATION_OPEN\"}"))
                .andExpect(status().isOk());

        MvcResult linksRes = mockMvc.perform(get("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/public-links")
                        .cookie(session.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode links = objectMapper.readTree(linksRes.getResponse().getContentAsString());
        assertThat(links.size()).isEqualTo(1);
        String regToken = links.get(0).get("token").asText();
        assertThat(links.get(0).get("linkType").asText()).isEqualTo("REGISTRATION");

        // 5. Public QR PNG downloads cleanly with PNG magic header
        MvcResult qrRes = mockMvc.perform(get("/api/v1/public/links/registration/" + regToken + "/qr.png"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/png"))
                .andReturn();
        byte[] qrBytes = qrRes.getResponse().getContentAsByteArray();
        assertThat(qrBytes.length).isGreaterThan(100);
        assertThat(qrBytes[0]).isEqualTo((byte) 0x89);
        assertThat(qrBytes[1]).isEqualTo((byte) 'P');

        // 6. Public registration page resolves fields & accepts PNG file upload without login
        mockMvc.perform(get("/api/v1/public/links/registration/" + regToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessible").value(true))
                .andExpect(jsonPath("$.tournament.formFields.length()").value(3));

        byte[] minimalPng = new byte[]{(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0};
        MockMultipartFile photoFile = new MockMultipartFile("file", "badge.png", "image/png", minimalPng);
        MvcResult uploadRes = mockMvc.perform(multipart("/api/v1/public/links/registration/" + regToken + "/upload")
                        .file(photoFile))
                .andExpect(status().isOk())
                .andReturn();
        String uploadedAssetId = objectMapper.readTree(uploadRes.getResponse().getContentAsString()).get("assetId").asText();

        // 7. Backend validation rejects invalid custom field pattern & missing file
        mockMvc.perform(post("/api/v1/public/links/registration/" + regToken + "/submit")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId":"%s",
                                  "fullName":"Aarav Sharma",
                                  "email":"aarav@corp.test",
                                  "phone":"+919820011223",
                                  "gender":"MALE",
                                  "dateOfBirth":"1994-06-15",
                                  "customValues":[
                                    {"fieldKey":"employee_id","valueText":"INVALID"},
                                    {"fieldKey":"department","valueText":"Engineering"},
                                    {"fieldKey":"player_photo","fileAssetId":"%s"}
                                  ]
                                }""".formatted(cid, uploadedAssetId)))
                .andExpect(status().isBadRequest());

        // Valid public submission succeeds
        mockMvc.perform(post("/api/v1/public/links/registration/" + regToken + "/submit")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId":"%s",
                                  "fullName":"Aarav Sharma",
                                  "email":"aarav@corp.test",
                                  "phone":"+919820011223",
                                  "gender":"MALE",
                                  "dateOfBirth":"1994-06-15",
                                  "customValues":[
                                    {"fieldKey":"employee_id","valueText":"EMP-1042"},
                                    {"fieldKey":"department","valueText":"Engineering"},
                                    {"fieldKey":"player_photo","fileAssetId":"%s"}
                                  ]
                                }""".formatted(cid, uploadedAssetId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));

        // Duplicate email in category blocked by EMAIL_CATEGORY rule
        mockMvc.perform(post("/api/v1/public/links/registration/" + regToken + "/submit")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId":"%s",
                                  "fullName":"Aarav Duplicate",
                                  "email":"AARAV@corp.test",
                                  "phone":"+919820011224",
                                  "gender":"MALE",
                                  "dateOfBirth":"1994-06-15",
                                  "customValues":[
                                    {"fieldKey":"employee_id","valueText":"EMP-1042"},
                                    {"fieldKey":"department","valueText":"Engineering"},
                                    {"fieldKey":"player_photo","fileAssetId":"%s"}
                                  ]
                                }""".formatted(cid, uploadedAssetId)))
                .andExpect(status().isConflict());

        // 8. Organizer dashboard filter/search & XLSX/CSV export work with custom values
        mockMvc.perform(get("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations?q=EMP-1042")
                        .cookie(session.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].customValues[?(@.fieldKey=='employee_id')].valueText").value("EMP-1042"));

        MvcResult xlsxRes = mockMvc.perform(get("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/export?format=xlsx")
                        .cookie(session.cookie()))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .andReturn();
        assertThat(xlsxRes.getResponse().getContentAsByteArray().length).isGreaterThan(500);

        MvcResult csvRes = mockMvc.perform(get("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/export?format=csv")
                        .cookie(session.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(csvRes.getResponse().getContentAsString()).contains("Employee Number").contains("EMP-1042");

        // 9. Deactivating/expiring registration link blocks public access & closing registration blocks submit
        mockMvc.perform(patch("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/public-links/REGISTRATION")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));

        mockMvc.perform(get("/api/v1/public/links/registration/" + regToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessible").value(false))
                .andExpect(jsonPath("$.blockCode").value("INACTIVE"));

        mockMvc.perform(post("/api/v1/public/links/registration/" + regToken + "/submit")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + cid + "\",\"fullName\":\"Late Entry\",\"email\":\"late@corp.test\"}"))
                .andExpect(status().isGone());

        // 10. Generate Live Scoring link, verify read-only & PII-free response, then test expiry & revoke
        MvcResult liveLinkRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/public-links/LIVE_SCORING/regenerate")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":true}"))
                .andExpect(status().isOk())
                .andReturn();
        String liveToken = objectMapper.readTree(liveLinkRes.getResponse().getContentAsString()).get("token").asText();

        MvcResult liveData = mockMvc.perform(get("/api/v1/public/links/live-scoring/" + liveToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessible").value(true))
                .andExpect(jsonPath("$.tournament.name").value("Corporate Inter-Dept Cup"))
                .andReturn();
        String liveBody = liveData.getResponse().getContentAsString();
        assertThat(liveBody).doesNotContain("aarav@corp.test").doesNotContain("9820011223");

        // Expired live scoring link blocks access
        String past = Instant.now().minusSeconds(60).toString();
        mockMvc.perform(patch("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/public-links/LIVE_SCORING")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":true,\"expiresAt\":\"" + past + "\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/public/links/live-scoring/" + liveToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessible").value(false))
                .andExpect(jsonPath("$.blockCode").value("EXPIRED"));

        // Revoking link removes active link & blocks QR/stream
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/public-links/LIVE_SCORING/revoke")
                        .cookie(session.cookie()).with(csrf()))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/public/links/live-scoring/" + liveToken + "/qr.png"))
                .andExpect(status().isGone());
    }

    private record OrgSession(String orgId, MockCookie cookie) {}

    private OrgSession registerOrg(String email, String orgName) throws Exception {
        MvcResult reg = mockMvc.perform(post("/api/v1/auth/register-organization")
                        .with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizationName":"%s",
                                  "administratorName":"Owner Admin",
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
