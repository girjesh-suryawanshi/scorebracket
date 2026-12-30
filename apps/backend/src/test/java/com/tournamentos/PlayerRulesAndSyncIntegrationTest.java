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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
class PlayerRulesAndSyncIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void manualSyncedRegistrationUniqueIdentityLimitsWeightRunCategoriesAndSafeRuleEdits() throws Exception {
        var session = registerOrg("rules-sync@matcharena.test", "Apex Corporate Badminton");

        // 1. Create tournament & publish registration
        MvcResult tRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"Masters & Corporate Cup",
                                  "level":"CORPORATE",
                                  "tournamentType":"EMPLOYEE",
                                  "venueName":"Indore Arena",
                                  "city":"Indore",
                                  "startDate":"2026-12-20",
                                  "endDate":"2026-12-22"
                                }"""))
                .andExpect(status().isCreated())
                .andReturn();
        String tid = objectMapper.readTree(tRes.getResponse().getContentAsString()).get("id").asText();

        // 2. Create MS, WRD (Weight-Run Doubles) & WRXD (Weight-Run Mixed Doubles) categories
        String msId = createCategory(session, tid, "Men's Singles", "MS", "SINGLES", "MALE", "OPEN");
        String wrdId = createCategory(session, tid, "Weight-Run Doubles (45+)", "WRD", "DOUBLES", "MIXED", "WEIGHT_RUNNER");
        String wrxdId = createCategory(session, tid, "Weight-Run Mixed Doubles (45+)", "WRXD", "DOUBLES", "MIXED", "WEIGHT_RUNNER");

        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"PUBLISHED\",\"notes\":\"Publish first\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"REGISTRATION_OPEN\",\"notes\":\"Open for test\"}"))
                .andExpect(status().isOk());

        // 3. Configure custom dynamic form field `employee_number`
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/form-fields")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fieldKey":"employee_number",
                                  "label":"Employee Number",
                                  "fieldType":"TEXT",
                                  "required":false,
                                  "sortOrder":1
                                }"""))
                .andExpect(status().isCreated());

        // 4. Configure Simple Unique ID (`employee_number`) + Max 2 Categories Per Player
        mockMvc.perform(put("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registration-rules")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "uniqueIdentityRule":{
                                    "enabled":true,
                                    "mode":"SIMPLE",
                                    "attributeKeys":["employee_number"],
                                    "scope":"TOURNAMENT",
                                    "mandatoryOnRegistration":false,
                                    "legacyDuplicateRule":"PLAYER_CATEGORY"
                                  },
                                  "categoryLimitRule":{
                                    "enabled":true,
                                    "maxCategoriesPerPlayer":2,
                                    "limitScope":"TOURNAMENT",
                                    "groupMaxLimits":{},
                                    "eligibleCategoryIds":[],
                                    "restrictedCombinations":[]
                                  },
                                  "resolutionPolicy":"FUTURE_ONLY",
                                  "confirmApply":true,
                                  "reason":"Initial corporate rule configuration"
                                }"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.uniqueIdentityRule.enabled").value(true))
                .andExpect(jsonPath("$.categoryLimitRule.maxCategoriesPerPlayer").value(2));

        // 5. Generate public tokenized link for registration sync checks
        MvcResult linkRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/public-links/REGISTRATION/regenerate")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":true}"))
                .andExpect(status().isOk())
                .andReturn();
        String regToken = objectMapper.readTree(linkRes.getResponse().getContentAsString()).get("token").asText();

        // 6. Manual Synced Registration (`manual-with-player`): Athlete A (born 1974, EMP-101)
        MvcResult man1 = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/manual-with-player")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId":"%s",
                                  "fullName":"Vikram Joshi",
                                  "email":"vikram.j@corp.test",
                                  "phone":"+91 9811122233",
                                  "gender":"MALE",
                                  "dateOfBirth":"1974-05-10",
                                  "customValues":[{"fieldKey":"employee_number","valueText":"EMP-101"}]
                                }""".formatted(msId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("APPROVED"))
                .andReturn();
        String vikramId = objectMapper.readTree(man1.getResponse().getContentAsString()).get("player1Id").asText();

        // Verify custom_attributes_json was synced on Player record
        MvcResult pGet = mockMvc.perform(get("/api/v1/organizations/" + session.orgId() + "/players/" + vikramId)
                        .cookie(session.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(pGet.getResponse().getContentAsString()).contains("EMP-101");

        // 7. Public registration duplicate via normalized employee_number ("  emp-101 ") -> 409 Conflict without PII leak
        MvcResult dupPub = mockMvc.perform(post("/api/v1/public/links/registration/" + regToken + "/submit")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId":"%s",
                                  "fullName":"Vikram J.",
                                  "email":"alt.vikram@corp.test",
                                  "phone":"+91 9999988888",
                                  "gender":"MALE",
                                  "dateOfBirth":"1974-05-10",
                                  "customValues":[{"fieldKey":"employee_number","valueText":"  emp-101 "}]
                                }""".formatted(msId)))
                .andExpect(status().isConflict())
                .andReturn();
        assertThat(dupPub.getResponse().getContentAsString()).doesNotContain("vikram.j@corp.test");

        // 8. Blank optional employee_number must NOT collide with another blank optional player!
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/manual-with-player")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId":"%s",
                                  "fullName":"Sunita Verma",
                                  "email":"sunita.v@corp.test",
                                  "phone":"+91 9822233344",
                                  "gender":"FEMALE",
                                  "dateOfBirth":"1976-08-22",
                                  "partnerWanted":true
                                }""".formatted(wrdId)))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/manual-with-player")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId":"%s",
                                  "fullName":"Meera Nair",
                                  "email":"meera.n@corp.test",
                                  "phone":"+91 9822233345",
                                  "gender":"FEMALE",
                                  "dateOfBirth":"1975-07-12",
                                  "partnerWanted":true
                                }""".formatted(wrdId)))
                .andExpect(status().isCreated());

        // 9. Weight-Run Doubles age check (>45): under-45 partner rejected
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/manual-with-player")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId":"%s",
                                  "fullName":"Young Athlete",
                                  "email":"young@corp.test",
                                  "gender":"MALE",
                                  "dateOfBirth":"2002-01-01",
                                  "partnerWanted":true
                                }""".formatted(wrdId)))
                .andExpect(status().isBadRequest());

        // 10. Weight-Run Mixed Doubles (WRXD): reject Male + Male pair, accept 45+ Male (Vikram, category #2) + Female (Ritu, #1)
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/manual-with-player")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId":"%s",
                                  "fullName":"Rohan Kale",
                                  "email":"rohan@corp.test",
                                  "gender":"MALE",
                                  "dateOfBirth":"1973-03-14",
                                  "partnerFullName":"Suresh Nair",
                                  "partnerEmail":"suresh@corp.test",
                                  "partnerGender":"MALE",
                                  "partnerDateOfBirth":"1972-02-11"
                                }""".formatted(wrxdId)))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/manual-with-player")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId":"%s",
                                  "existingPlayerId":"%s",
                                  "partnerFullName":"Ritu Sen",
                                  "partnerEmail":"ritu.sen@corp.test",
                                  "partnerPhone":"+91 9833344455",
                                  "partnerGender":"FEMALE",
                                  "partnerDateOfBirth":"1975-09-09",
                                  "teamName":"Masters Mixed"
                                }""".formatted(wrxdId, vikramId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.entryType").value("DOUBLES"));

        // 11. Vikram already entered MS (#1) + WRXD (#2). Trying to enter WRD (#3) must be blocked by maxCategoriesPerPlayer=2!
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/manual-with-player")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId":"%s",
                                  "existingPlayerId":"%s",
                                  "partnerWanted":true
                                }""".formatted(wrdId, vikramId)))
                .andExpect(status().isConflict());

        // 12. Preview impact when reducing maxCategoriesPerPlayer to 1 -> must surface conflict on Vikram
        MvcResult impactRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registration-rules/preview-impact")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "uniqueIdentityRule":{"enabled":true,"mode":"COMPOSITE","attributeKeys":["full_name","date_of_birth"],"scope":"TOURNAMENT","mandatoryOnRegistration":false,"legacyDuplicateRule":"PLAYER_CATEGORY"},
                                  "categoryLimitRule":{"enabled":true,"maxCategoriesPerPlayer":1,"limitScope":"TOURNAMENT"}
                                }"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasConflicts").value(true))
                .andReturn();
        JsonNode impactJson = objectMapper.readTree(impactRes.getResponse().getContentAsString());
        assertThat(impactJson.get("categoryLimitConflicts").size()).isGreaterThanOrEqualTo(1);

        // STRICT_VALIDATED blocked with 409; FUTURE_ONLY with confirmApply succeeds and logs audit record
        mockMvc.perform(put("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registration-rules")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "uniqueIdentityRule":{"enabled":true,"mode":"COMPOSITE","attributeKeys":["full_name","date_of_birth"],"scope":"TOURNAMENT","mandatoryOnRegistration":false,"legacyDuplicateRule":"PLAYER_CATEGORY"},
                                  "categoryLimitRule":{"enabled":true,"maxCategoriesPerPlayer":1,"limitScope":"TOURNAMENT"},
                                  "resolutionPolicy":"STRICT_VALIDATED",
                                  "confirmApply":true
                                }"""))
                .andExpect(status().isConflict());

        mockMvc.perform(put("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registration-rules")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "uniqueIdentityRule":{"enabled":true,"mode":"COMPOSITE","attributeKeys":["full_name","date_of_birth"],"scope":"TOURNAMENT","mandatoryOnRegistration":false,"legacyDuplicateRule":"PLAYER_CATEGORY"},
                                  "categoryLimitRule":{"enabled":true,"maxCategoriesPerPlayer":1,"limitScope":"TOURNAMENT"},
                                  "resolutionPolicy":"FUTURE_ONLY",
                                  "confirmApply":true,
                                  "reason":"Composite rule shift"
                                }"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.auditLogs").isNotEmpty());

        // Composite duplicate check: another entry for Vikram Joshi + 1974-05-10 with DIFFERENT email blocked!
        mockMvc.perform(post("/api/v1/public/links/registration/" + regToken + "/submit")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId":"%s",
                                  "fullName":"  vikram   joshi ",
                                  "email":"brandnew.vikram@corp.test",
                                  "phone":"+91 9844455566",
                                  "gender":"MALE",
                                  "dateOfBirth":"1974-05-10"
                                }""".formatted(msId)))
                .andExpect(status().isConflict());

        // 13. Safe category deletion protection & deactivate -> ARCHIVED
        mockMvc.perform(delete("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories/" + wrxdId)
                        .cookie(session.cookie()).with(csrf()))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories/" + wrxdId + "/deactivate")
                        .cookie(session.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ARCHIVED"));
    }

    @Test
    void verifiesSegmentOverrideRulesAndLiveEligibilityPreCheck() throws Exception {
        var session = registerOrg("segments@matcharena.test", "Malwa Veterans Club");

        MvcResult tRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"Employee & Veterans Championship",
                                  "level":"CORPORATE",
                                  "tournamentType":"INTERNAL_EVENT",
                                  "venueName":"Bhopal Hall",
                                  "city":"Bhopal",
                                  "startDate":"2026-12-20",
                                  "endDate":"2026-12-22"
                                }"""))
                .andExpect(status().isCreated()).andReturn();
        String tid = objectMapper.readTree(tRes.getResponse().getContentAsString()).get("id").asText();

        String msId = createCategory(session, tid, "Men's Singles", "MS", "SINGLES", "MALE", "OPEN");
        String mdId = createCategory(session, tid, "Men's Doubles", "MD", "DOUBLES", "MALE", "OPEN");
        String wsId = createCategory(session, tid, "Women's Singles", "WS", "SINGLES", "FEMALE", "OPEN");
        String wdId = createCategory(session, tid, "Women's Doubles", "WD", "DOUBLES", "FEMALE", "OPEN");
        String xdId = createCategory(session, tid, "Mixed Doubles", "XD", "DOUBLES", "MIXED", "OPEN");
        String wrId = createCategory(session, tid, "Veterans Singles (45+)", "WR", "SINGLES", "MIXED", "WEIGHT_RUNNER");
        String wrdId = createCategory(session, tid, "Veterans Doubles (45+)", "WRD", "DOUBLES", "MIXED", "WEIGHT_RUNNER");

        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/form-fields/apply-template")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "level":"CORPORATE", "tournamentType":"INTERNAL_EVENT", "mode":"MERGE" }"""))
                .andExpect(status().isOk());

        // Default max = 2; Female exception = 3; Veterans (>45) = Unlimited; Unique ID = employee_number
        mockMvc.perform(put("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registration-rules")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "uniqueIdentityRule":{"enabled":true,"mode":"SIMPLE","attributeKeys":["employee_number"],"scope":"TOURNAMENT","mandatoryOnRegistration":true},
                                  "categoryLimitRule":{
                                    "enabled":true,
                                    "maxCategoriesPerPlayer":2,
                                    "limitScope":"TOURNAMENT",
                                    "segmentOverrides":[
                                      {"id":"ov_f","label":"Female Players Bonus","gender":"FEMALE","maxCategoriesPerPlayer":3,"allowUnlimited":false},
                                      {"id":"ov_v","label":"Veterans Age 45+ Bonus","gender":"ANY","minAge":46,"matchVeteranCategory":true,"allowUnlimited":true}
                                    ]
                                  },
                                  "confirmApply":true,
                                  "resolutionPolicy":"FUTURE_ONLY"
                                }"""))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "targetStatus": "PUBLISHED" }""")).andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "targetStatus": "REGISTRATION_OPEN" }""")).andExpect(status().isOk());

        MvcResult linkRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/public-links/REGISTRATION/regenerate")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":true}"))
                .andExpect(status().isOk()).andReturn();
        String token = objectMapper.readTree(linkRes.getResponse().getContentAsString()).get("token").asText();

        // 1. Standard Male (age 30, EMP-1001) enters MS + MD (2 categories) -> OK; trying XD (#3) fails with Default Limit!
        mockMvc.perform(post("/api/v1/public/links/registration/" + token + "/submit-multi")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName":"Arjun Mehta",
                                  "email":"arjun@corp.test",
                                  "phone":"+91 9810000001",
                                  "gender":"MALE",
                                  "dateOfBirth":"1996-04-01",
                                  "customValues":[
                                    {"fieldKey":"employee_number","valueText":"EMP-1001"},
                                    {"fieldKey":"department_name","valueText":"Engineering"},
                                    {"fieldKey":"place_of_posting","valueText":"Bhopal HQ"}
                                  ],
                                  "categoryEntries":[
                                    {"categoryId":"%s"},
                                    {"categoryId":"%s","partnerWanted":true}
                                  ]
                                }""".formatted(msId, mdId)))
                .andExpect(status().isOk());

        // Pre-check when EMP-1001 tries to add XD (#3): immediately detects 2/2 used under Default Limit -> eligible=false
        mockMvc.perform(post("/api/v1/public/links/registration/" + token + "/check-eligibility")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "selectedCategoryIds":["%s"],
                                  "fullName":"Arjun Mehta",
                                  "email":"arjun.other@corp.test",
                                  "gender":"MALE",
                                  "dateOfBirth":"1996-04-01",
                                  "customValues":[{"fieldKey":"employee_number","valueText":"EMP-1001"}]
                                }""".formatted(xdId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.eligible").value(false))
                .andExpect(jsonPath("$.existingCategoryCount").value(2))
                .andExpect(jsonPath("$.remainingSlots").value(0))
                .andExpect(jsonPath("$.issues[0].title").value("Category limit exceeded (3 total vs max 2)"));

        // 2. Female player (age 28, EMP-2001) enters WS + WD + XD (3 categories!) -> pre-check eligible=true & submit succeeds!
        mockMvc.perform(post("/api/v1/public/links/registration/" + token + "/check-eligibility")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "selectedCategoryIds":["%s","%s","%s"],
                                  "gender":"FEMALE",
                                  "dateOfBirth":"1998-06-15",
                                  "customValues":[{"fieldKey":"employee_number","valueText":"EMP-2001"}]
                                }""".formatted(wsId, wdId, xdId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.eligible").value(true))
                .andExpect(jsonPath("$.allowedMaxCategories").value(3));

        mockMvc.perform(post("/api/v1/public/links/registration/" + token + "/submit-multi")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName":"Neha Joshi",
                                  "email":"neha@corp.test",
                                  "phone":"+91 9810000002",
                                  "gender":"FEMALE",
                                  "dateOfBirth":"1998-06-15",
                                  "customValues":[
                                    {"fieldKey":"employee_number","valueText":"EMP-2001"},
                                    {"fieldKey":"department_name","valueText":"Engineering"},
                                    {"fieldKey":"place_of_posting","valueText":"Bhopal HQ"}
                                  ],
                                  "categoryEntries":[
                                    {"categoryId":"%s"},
                                    {"categoryId":"%s","partnerWanted":true},
                                    {"categoryId":"%s","partnerWanted":true}
                                  ]
                                }""".formatted(wsId, wdId, xdId)))
                .andExpect(status().isOk());

        // 3. Veteran Male (age 49, EMP-3001) enters MS + MD + WR + WRD (4 categories!) -> unlimited under Veterans rule!
        mockMvc.perform(post("/api/v1/public/links/registration/" + token + "/submit-multi")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName":"Rajesh Kulkarni",
                                  "email":"rajesh@corp.test",
                                  "phone":"+91 9810000003",
                                  "gender":"MALE",
                                  "dateOfBirth":"1977-02-10",
                                  "customValues":[
                                    {"fieldKey":"employee_number","valueText":"EMP-3001"},
                                    {"fieldKey":"department_name","valueText":"Operations"},
                                    {"fieldKey":"place_of_posting","valueText":"Indore Plant"}
                                  ],
                                  "categoryEntries":[
                                    {"categoryId":"%s"},
                                    {"categoryId":"%s","partnerWanted":true},
                                    {"categoryId":"%s"},
                                    {"categoryId":"%s","partnerWanted":true}
                                  ]
                                }""".formatted(msId, mdId, wrId, wrdId)))
                .andExpect(status().isOk());

        // 4. Pre-check catches age <= 45 attempting Veterans category
        mockMvc.perform(post("/api/v1/public/links/registration/" + token + "/check-eligibility")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "selectedCategoryIds":["%s"],
                                  "gender":"MALE",
                                  "dateOfBirth":"1992-01-01",
                                  "customValues":[{"fieldKey":"employee_number","valueText":"EMP-4001"}]
                                }""".formatted(wrId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.eligible").value(false))
                .andExpect(jsonPath("$.issues[0].title").value("Age requirement not met for Veterans Singles (45+)"));
    }

    private String createCategory(OrgSession s, String tid, String name, String disc, String format, String gender, String ageGroup) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/categories")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"%s",
                                  "discipline":"%s",
                                  "matchFormat":"%s",
                                  "gender":"%s",
                                  "ageGroup":"%s",
                                  "drawFormat":"KNOCKOUT",
                                  "maxEntries":16,
                                  "entryFeeMinor":0
                                }""".formatted(name, disc, format, gender, ageGroup)))
                .andExpect(status().isCreated())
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
                                  "administratorName":"Rules Admin",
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
