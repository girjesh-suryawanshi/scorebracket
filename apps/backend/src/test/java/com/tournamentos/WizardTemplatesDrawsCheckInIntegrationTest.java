package com.tournamentos;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.hamcrest.Matchers;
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
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
class WizardTemplatesDrawsCheckInIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void verifiesIntelligentTemplatesManualDrawsRevisionsAndSecureQrCheckInWithOtpAndMatchScope() throws Exception {
        var org = registerOrg("enhanced-org@shuttle.test", "TechCorp Badminton Org");

        // 1. 8-step Wizard creation (Step 1..8) with CORPORATE + INTERNAL_EVENT
        MvcResult tRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "TechCorp Annual Badminton 2026",
                                  "level": "CORPORATE",
                                  "tournamentType": "INTERNAL_EVENT",
                                  "venueName": "TechCorp Indoor Hall",
                                  "city": "Pune",
                                  "startDate": "2026-12-20",
                                  "endDate": "2026-12-22",
                                  "defaultDrawFormat": "KNOCKOUT",
                                  "defaultSeparationMode": "FIRST_ROUND",
                                  "currentWizardStep": 8
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.currentWizardStep").value(8))
                .andExpect(jsonPath("$.defaultDrawFormat").value("KNOCKOUT"))
                .andReturn();
        String tid = objectMapper.readTree(tRes.getResponse().getContentAsString()).get("id").asText();

        // 2. Intelligent template suggestions for CORPORATE, SCHOOL, COLLEGE, OPEN
        mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/registrations/form-fields/suggest-template")
                        .param("level", "CORPORATE").param("tournamentType", "INTERNAL_EVENT")
                        .cookie(org.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.templateCode").value("CORPORATE_INTERNAL"))
                .andExpect(jsonPath("$.suggestedFields[?(@.fieldKey=='employee_number')]").exists())
                .andExpect(jsonPath("$.suggestedFields[?(@.fieldKey=='department_name')]").exists());

        mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/registrations/form-fields/suggest-template")
                        .param("level", "SCHOOL").param("tournamentType", "INTER_SCHOOL")
                        .cookie(org.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.templateCode").value("SCHOOL_EVENT"))
                .andExpect(jsonPath("$.suggestedFields[?(@.fieldKey=='admission_number')]").exists())
                .andExpect(jsonPath("$.suggestedFields[?(@.fieldKey=='guardian_contact')]").exists());

        mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/registrations/form-fields/suggest-template")
                        .param("level", "COLLEGE").param("tournamentType", "INTER_COLLEGE")
                        .cookie(org.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.templateCode").value("COLLEGE_UNIVERSITY"))
                .andExpect(jsonPath("$.suggestedFields[?(@.fieldKey=='enrollment_number')]").exists());

        // Apply CORPORATE template, add a custom org field, then MERGE SCHOOL -> preserves custom field!
        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/registrations/form-fields/apply-template")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"level\":\"CORPORATE\",\"tournamentType\":\"INTERNAL_EVENT\",\"mode\":\"MERGE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.templateCode").value("CORPORATE_INTERNAL"));

        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/registrations/form-fields")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fieldKey\":\"tshirt_size\",\"label\":\"Jersey Size\",\"fieldType\":\"DROPDOWN\",\"required\":false,\"optionsJson\":\"[\\\"M\\\",\\\"L\\\",\\\"XL\\\"]\"}"))
                .andExpect(status().isCreated());

        MvcResult mergeRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/registrations/form-fields/apply-template")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"level\":\"SCHOOL\",\"tournamentType\":\"INTER_SCHOOL\",\"mode\":\"MERGE\"}"))
                .andExpect(status().isOk()).andReturn();
        String mergedJson = mergeRes.getResponse().getContentAsString();
        assertThat(mergedJson).contains("tshirt_size").contains("admission_number").contains("employee_number");

        // Switch cleanly back to CORPORATE REPLACE before registering 4 corporate employees
        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/registrations/form-fields/apply-template")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"level\":\"CORPORATE\",\"tournamentType\":\"INTERNAL_EVENT\",\"mode\":\"REPLACE\"}"))
                .andExpect(status().isOk());

        // 3. Create Category & 4 Approved Players (with corporate customValues)
        String catId = createCat(org, tid, "Employee Singles", "MS");
        List<String> regIds = new ArrayList<>();
        List<String> regCodes = new ArrayList<>();
        for (int i = 1; i <= 4; i++) {
            String pid = createPlayer(org, "Player " + i, "p" + i + "@techcorp.test", "+91980000000" + i);
            MvcResult regRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/registrations")
                            .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "categoryId": "%s",
                                      "playerId": "%s",
                                      "customValues": [
                                        {"fieldKey": "employee_number", "valueText": "EMP-10%d"},
                                        {"fieldKey": "department_name", "valueText": "Engineering"},
                                        {"fieldKey": "place_of_posting", "valueText": "Pune HQ"}
                                      ]
                                    }""".formatted(catId, pid, i)))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.status").value("APPROVED"))
                    .andReturn();
            JsonNode rn = objectMapper.readTree(regRes.getResponse().getContentAsString());
            regIds.add(rn.get("id").asText());
            regCodes.add(rn.get("registrationCode").asText());
        }

        // Publish tournament so public check-in tokens are accessible
        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"PUBLISHED\"}"))
                .andExpect(status().isOk());

        // 4. Manual Draw Creation, BYE assign, Participant Add/Remove, Published Unlock & Revision History
        MvcResult blankDrawRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories/" + catId + "/draws/manual")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"format\":\"KNOCKOUT\",\"startBlank\":true,\"slotCount\":4}"))
                .andExpect(status().isOk()).andReturn();
        JsonNode blankDraw = objectMapper.readTree(blankDrawRes.getResponse().getContentAsString());
        String match1Id = blankDraw.get("matches").get(0).get("id").asText();
        String match2Id = blankDraw.get("matches").get(1).get("id").asText();

        // Place Player 1 & Player 2 into Match 1, verify duplicate placement in Match 2 is rejected (409)
        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories/" + catId + "/draws/participants/add")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"matchId\":\"" + match1Id + "\",\"slotNumber\":1,\"registrationId\":\"" + regIds.get(0) + "\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories/" + catId + "/draws/participants/add")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"matchId\":\"" + match2Id + "\",\"slotNumber\":1,\"registrationId\":\"" + regIds.get(0) + "\"}"))
                .andExpect(status().isConflict());

        // Place Player 2, 3, 4 cleanly, then publish, then test unlock protection + audit trail
        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories/" + catId + "/draws/participants/add")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"matchId\":\"" + match1Id + "\",\"slotNumber\":2,\"registrationId\":\"" + regIds.get(1) + "\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories/" + catId + "/draws/participants/add")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"matchId\":\"" + match2Id + "\",\"slotNumber\":1,\"registrationId\":\"" + regIds.get(2) + "\"}"))
                .andExpect(status().isOk());

        // Assign BYE on Match 2 slot 2 -> Match 2 auto-advances Player 3!
        MvcResult byeRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories/" + catId + "/draws/assign-bye")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"matchId\":\"" + match2Id + "\",\"slotNumber\":2}"))
                .andExpect(status().isOk()).andReturn();
        JsonNode finalDrawBeforePub = objectMapper.readTree(byeRes.getResponse().getContentAsString());
        assertThat(finalDrawBeforePub.get("matches").get(2).get("participants").get(1).get("displayName").asText())
                .contains("Player 3");

        // Publish draw -> locked against unconfirmed swap -> unlock with mandatory reason -> verify revision history
        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories/" + catId + "/draws/publish")
                        .cookie(org.cookie()).with(csrf()))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories/" + catId + "/draws/swap")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"matchAId\":\"" + match1Id + "\",\"slotA\":1,\"matchBId\":\"" + match2Id + "\",\"slotB\":1}"))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories/" + catId + "/draws/unlock")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Late withdrawal seed update\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DRAFT"));

        mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories/" + catId + "/draws/revisions")
                        .cookie(org.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(Matchers.greaterThanOrEqualTo(6)));

        // Group Stage manual reassignment check
        String grpCatId = createCat(org, tid, "Group League Singles", "WS");
        List<String> grpRegs = new ArrayList<>();
        for (int i = 1; i <= 6; i++) {
            String pid = createPlayer(org, "Grp Player " + i, "gp" + i + "@techcorp.test", "+91981111110" + i);
            MvcResult rr = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/registrations")
                            .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "categoryId": "%s",
                                      "playerId": "%s",
                                      "customValues": [
                                        {"fieldKey": "employee_number", "valueText": "EMP-20%d"},
                                        {"fieldKey": "department_name", "valueText": "Operations"},
                                        {"fieldKey": "place_of_posting", "valueText": "Bengaluru"}
                                      ]
                                    }""".formatted(grpCatId, pid, i)))
                    .andExpect(status().isCreated()).andReturn();
            grpRegs.add(objectMapper.readTree(rr.getResponse().getContentAsString()).get("id").asText());
        }
        MvcResult grpDrawRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories/" + grpCatId + "/draws/generate")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"format\":\"GROUP_TO_KNOCKOUT\",\"groupCount\":2}"))
                .andExpect(status().isOk()).andReturn();
        JsonNode grpDraw = objectMapper.readTree(grpDrawRes.getResponse().getContentAsString());
        String groupAFirstReg = grpDraw.get("groups").get(0).get("memberItems").get(0).get("registrationId").asText();
        String groupBId = grpDraw.get("groups").get(1).get("id").asText();

        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories/" + grpCatId + "/draws/groups/reassign")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"registrationId\":\"" + groupAFirstReg + "\",\"targetGroupId\":\"" + groupBId + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.groups[1].members.length()").value(4));

        // 5. QR Check-In Session (Tournament & Match-specific), OTP verification, Duplicate protection & Dashboard Export
        MvcResult tourSessRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/check-ins/sessions")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"scopeType\":\"TOURNAMENT\",\"title\":\"Main Hall Check-In\",\"verificationMode\":\"FLEXIBLE\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").value(Matchers.startsWith("chk_")))
                .andReturn();
        String tourSessionId = objectMapper.readTree(tourSessRes.getResponse().getContentAsString()).get("id").asText();
        String tourToken = objectMapper.readTree(tourSessRes.getResponse().getContentAsString()).get("token").asText();

        // Public resolution returns zero player PII
        MvcResult pubCtx = mockMvc.perform(get("/api/v1/public/check-in/" + tourToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessible").value(true))
                .andReturn();
        assertThat(pubCtx.getResponse().getContentAsString()).doesNotContain("p1@techcorp.test");

        // Wrong contact fails 401
        mockMvc.perform(post("/api/v1/public/check-in/" + tourToken + "/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"method\":\"REG_CODE_CONTACT\",\"registrationCode\":\"" + regCodes.get(0) + "\",\"contact\":\"9999999999\"}"))
                .andExpect(status().isUnauthorized());

        // Valid Registration Code + Phone verifies & checks in Player 1
        mockMvc.perform(post("/api/v1/public/check-in/" + tourToken + "/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"method\":\"REG_CODE_CONTACT\",\"registrationCode\":\"" + regCodes.get(0) + "\",\"contact\":\"+919800000001\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.checkedIn").value(true))
                .andExpect(jsonPath("$.alreadyCheckedIn").value(false));

        // Second check-in attempt returns alreadyCheckedIn = true (duplicate prevented)
        mockMvc.perform(post("/api/v1/public/check-in/" + tourToken + "/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"method\":\"REG_CODE_CONTACT\",\"registrationCode\":\"" + regCodes.get(0) + "\",\"contact\":\"+919800000001\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.alreadyCheckedIn").value(true));

        // Player 2 uses Mobile OTP flow + Match-specific QR check-in (Match 1)!
        MvcResult matchSessRes = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/check-ins/sessions")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"scopeType\":\"MATCH\",\"matchId\":\"" + match1Id + "\",\"title\":\"Court 1 Match M-1\",\"verificationMode\":\"MOBILE_OTP\"}"))
                .andExpect(status().isCreated()).andReturn();
        String matchToken = objectMapper.readTree(matchSessRes.getResponse().getContentAsString()).get("token").asText();

        MvcResult otpReq = mockMvc.perform(post("/api/v1/public/check-in/" + matchToken + "/otp/request")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phone\":\"+919800000002\"}"))
                .andExpect(status().isOk()).andReturn();
        JsonNode otpNode = objectMapper.readTree(otpReq.getResponse().getContentAsString());
        String challengeId = otpNode.get("challengeId").asText();
        String sandboxOtp = otpNode.get("sandboxOtpPreview").asText();

        mockMvc.perform(post("/api/v1/public/check-in/" + matchToken + "/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"method\":\"MOBILE_OTP\",\"challengeId\":\"" + challengeId + "\",\"otp\":\"" + sandboxOtp + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.checkedIn").value(true))
                .andExpect(jsonPath("$.matchCode").value("M-1"));

        // Verify Match Operations reflects player2CheckedIn = true automatically!
        mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/operations")
                        .cookie(org.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.matches[0].player2CheckedIn").value(true));

        // Verify live attendance dashboard + CSV export + Admin undo correction with mandatory reason + revoke QR session
        mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/check-ins/dashboard")
                        .cookie(org.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalCheckedIn").value(2));

        mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/check-ins/" + regIds.get(0) + "/correct")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"action\":\"UNDO_CHECK_IN\",\"reason\":\"Left venue early\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalCheckedIn").value(1));

        mockMvc.perform(get("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/check-ins/export?format=csv")
                        .cookie(org.cookie()))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/check-ins/sessions/" + tourSessionId)
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":false}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/public/check-in/" + tourToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessible").value(false));
    }

    private record OrgActor(String orgId, MockCookie cookie) {}

    private OrgActor registerOrg(String email, String orgName) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register-organization")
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

    private String createCat(OrgActor org, String tid, String name, String disc) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "%s",
                                  "discipline": "%s",
                                  "matchFormat": "SINGLES",
                                  "gender": "MIXED",
                                  "ageGroup": "OPEN",
                                  "maxEntries": 16,
                                  "entryFeeMinor": 0
                                }""".formatted(name, disc)))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText();
    }

    private String createPlayer(OrgActor org, String name, String email, String phone) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/players")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "%s",
                                  "email": "%s",
                                  "phone": "%s",
                                  "gender": "MALE",
                                  "dateOfBirth": "1995-04-10"
                                }""".formatted(name, email, phone)))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText();
    }
}
