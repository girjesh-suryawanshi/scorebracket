package com.tournamentos;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tournamentos.scoring.ScoreSheetPdfGenerator;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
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
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
class WorkflowEnhancementsAndBugFixesIntegrationTest {

    private static final String CLUB_RAPID_RULE_ID = "00000000-0000-0000-0000-000000000102";
    private static final String BWF_STANDARD_RULE_ID = "00000000-0000-0000-0000-000000000101";

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void duplicateCategoriesClubRapidScoringAndScoreSheetGame3PdfFix() throws Exception {
        var session = registerOrg("clubrapid-bugs@matcharena.test", "Club Rapid & PDF Arena");

        // 1. Create Tournament with Club Rapid (Best of 3 to 15 pts)
        MvcResult tRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"Club Rapid Championship",
                                  "level":"CLUB",
                                  "tournamentType":"OPEN",
                                  "venueName":"Rapid Court Hall",
                                  "city":"Indore",
                                  "startDate":"2026-12-20",
                                  "endDate":"2026-12-22",
                                  "ruleSetId":"%s",
                                  "checkInEnabled":false
                                }""".formatted(CLUB_RAPID_RULE_ID)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.ruleSetId").value(CLUB_RAPID_RULE_ID))
                .andExpect(jsonPath("$.checkInEnabled").value(false))
                .andReturn();
        String tid = objectMapper.readTree(tRes.getResponse().getContentAsString()).get("id").asText();

        // 2. Duplicate Category Prevention: Create Men's Singles -> 201, exact duplicate -> 409 Conflict
        MvcResult catRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"Men's Singles",
                                  "discipline":"MS",
                                  "matchFormat":"SINGLES",
                                  "gender":"MALE",
                                  "ageGroup":"OPEN",
                                  "drawFormat":"KNOCKOUT",
                                  "maxEntries":16,
                                  "entryFeeMinor":0
                                }"""))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.rules.pointsToWin").value(15))
                .andExpect(jsonPath("$.rules.capPoints").value(21))
                .andReturn();
        String msId = objectMapper.readTree(catRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"Men's Singles",
                                  "discipline":"MS",
                                  "matchFormat":"SINGLES",
                                  "gender":"MALE",
                                  "ageGroup":"OPEN",
                                  "drawFormat":"KNOCKOUT",
                                  "maxEntries":16,
                                  "entryFeeMinor":0
                                }"""))
                .andExpect(status().isConflict());

        // Switching preset via PATCH syncs existing categories too: test switch to BWF then back to Club Rapid
        mockMvc.perform(patch("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid)
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"ruleSetId\":\"" + BWF_STANDARD_RULE_ID + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categories[0].rules.pointsToWin").value(21));

        mockMvc.perform(patch("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid)
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"ruleSetId\":\"" + CLUB_RAPID_RULE_ID + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categories[0].rules.pointsToWin").value(15))
                .andExpect(jsonPath("$.categories[0].rules.capPoints").value(21));

        // 3. Verify Optional QR Check-In (disabled) skips check-in gate cleanly & blocks new QR sessions
        mockMvc.perform(get("/api/v1/organizations/" + session.orgId() + "/dashboard")
                        .cookie(session.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tournaments[0].checkInEnabled").value(false));

        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/check-ins/sessions")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"scopeType\":\"TOURNAMENT\"}"))
                .andExpect(status().isConflict());

        // Register 2 approved players, generate draw, publish draw, start scoring WITHOUT check-in
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/manual-with-player")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + msId + "\",\"fullName\":\"Arjun Singh\",\"email\":\"arjun@rapid.test\",\"gender\":\"MALE\"}"))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/manual-with-player")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + msId + "\",\"fullName\":\"Vikram Rao\",\"email\":\"vikram@rapid.test\",\"gender\":\"MALE\"}"))
                .andExpect(status().isCreated());

        MvcResult drawRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories/" + msId + "/draws/generate")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"format\":\"KNOCKOUT\",\"randomSeed\":77}"))
                .andExpect(status().isOk())
                .andReturn();
        String matchId = objectMapper.readTree(drawRes.getResponse().getContentAsString())
                .get("matches").get(0).get("id").asText();

        // Start scoring session -> verify Club Rapid 15 points & interval 8
        MvcResult startRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/scoring/matches/" + matchId + "/start")
                        .cookie(session.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pointsToWin").value(15))
                .andExpect(jsonPath("$.capPoints").value(21))
                .andExpect(jsonPath("$.intervalAtPoints").value(8))
                .andReturn();

        int version = objectMapper.readTree(startRes.getResponse().getContentAsString()).get("version").asInt();
        // Score 15 points for Side 1 -> wins Game 1 at 15-0, advances to Game 2!
        for (int p = 0; p < 15; p++) {
            MvcResult pt = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/scoring/matches/" + matchId + "/commands")
                            .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                            .content("{\"clientEventId\":\"" + UUID.randomUUID() + "\",\"expectedVersion\":" + version + ",\"commandType\":\"POINT\",\"side\":1}"))
                    .andExpect(status().isOk())
                    .andReturn();
            version = objectMapper.readTree(pt.getResponse().getContentAsString()).get("version").asInt();
            if (p == 7) {
                mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/scoring/matches/" + matchId + "/commands")
                                .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                                .content("{\"clientEventId\":\"" + UUID.randomUUID() + "\",\"expectedVersion\":" + version + ",\"commandType\":\"RESUME_INTERVAL\"}"))
                        .andExpect(status().isOk());
                version++;
            }
        }
        // Score 15 points for Side 2 -> wins Game 2 15-0, enters Game 3 decider!
        for (int p = 0; p < 15; p++) {
            MvcResult pt = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/scoring/matches/" + matchId + "/commands")
                            .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                            .content("{\"clientEventId\":\"" + UUID.randomUUID() + "\",\"expectedVersion\":" + version + ",\"commandType\":\"POINT\",\"side\":2}"))
                    .andExpect(status().isOk())
                    .andReturn();
            version = objectMapper.readTree(pt.getResponse().getContentAsString()).get("version").asInt();
            if (p == 7) {
                mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/scoring/matches/" + matchId + "/commands")
                                .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                                .content("{\"clientEventId\":\"" + UUID.randomUUID() + "\",\"expectedVersion\":" + version + ",\"commandType\":\"RESUME_INTERVAL\"}"))
                        .andExpect(status().isOk());
                version++;
            }
        }
        // Score 15 points for Side 1 in Game 3 -> completes match under Club Rapid rules!
        for (int p = 0; p < 15; p++) {
            MvcResult pt = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/scoring/matches/" + matchId + "/commands")
                            .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                            .content("{\"clientEventId\":\"" + UUID.randomUUID() + "\",\"expectedVersion\":" + version + ",\"commandType\":\"POINT\",\"side\":1}"))
                    .andExpect(status().isOk())
                    .andReturn();
            version = objectMapper.readTree(pt.getResponse().getContentAsString()).get("version").asInt();
            if (p == 7) {
                mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/scoring/matches/" + matchId + "/commands")
                                .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                                .content("{\"clientEventId\":\"" + UUID.randomUUID() + "\",\"expectedVersion\":" + version + ",\"commandType\":\"RESUME_INTERVAL\"}"))
                        .andExpect(status().isOk());
                version++;
            }
        }

        // Verify Match Completed & Download Score Sheet PDF -> Game 3 contains BOTH Side A and Side B player details cleanly!
        mockMvc.perform(get("/api/v1/organizations/" + session.orgId() + "/scoring/matches/" + matchId)
                        .cookie(session.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"));

        byte[] pdfBytes = mockMvc.perform(get("/api/v1/organizations/" + session.orgId() + "/scoring/matches/" + matchId + "/scoresheet.pdf?mode=COMPLETED")
                        .cookie(session.cookie()))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();

        try (PDDocument doc = Loader.loadPDF(pdfBytes)) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1);
            String text = new PDFTextStripper().getText(doc);
            assertThat(text).contains("GAME 1", "GAME 2", "GAME 3");
            assertThat(text).contains("Best of 3 to 15 pts");
            assertThat(text).contains("Arjun Singh");
            assertThat(text).contains("Vikram Rao");
            // Check exact row occurrences: both Side A and Side B appear across all 3 games (Game 1, Game 2, Game 3)
            int vikramRows = text.split("A: Vikram Rao|B: Vikram Rao", -1).length - 1;
            int arjunRows = text.split("A: Arjun Singh|B: Arjun Singh", -1).length - 1;
            assertThat(vikramRows).isEqualTo(3);
            assertThat(arjunRows).isEqualTo(3);
        }

        // Also test Doubles Game 3 ScoreSheetPdfGenerator directly & save visual PNG for inspection
        byte[] doublesPdf = ScoreSheetPdfGenerator.generatePdf(new ScoreSheetPdfGenerator.ScoreSheetSpec(
                false,
                "Club Rapid & PDF Arena",
                null,
                "Club Rapid Championship",
                "Indore",
                "20 Dec 2026",
                "Men's Doubles",
                "DOUBLES",
                "MD-1",
                "Final",
                "Court 1",
                "16:00",
                "COMPLETED",
                "Ref K. Sharma",
                "Arjun / Rohan",
                1,
                null,
                "Vikram / Kabir",
                2,
                null,
                3,
                15,
                8,
                2,
                "38 min",
                1,
                "Arjun / Rohan",
                "15-10, 12-15, 15-11",
                List.of(
                        new ScoreSheetPdfGenerator.GameLineSpec(1, 15, 10, 1),
                        new ScoreSheetPdfGenerator.GameLineSpec(2, 12, 15, 2),
                        new ScoreSheetPdfGenerator.GameLineSpec(3, 15, 11, 1)
                )
        ));
        try (PDDocument dDoc = Loader.loadPDF(doublesPdf)) {
            String dText = new PDFTextStripper().getText(dDoc);
            assertThat(dText.split("B: Vikram / Kabir", -1).length - 1).isEqualTo(3);
            var img = new org.apache.pdfbox.rendering.PDFRenderer(dDoc).renderImageWithDPI(0, 150);
            var outPng = java.nio.file.Path.of("C:/Users/MPPKVVCL/.gemini/antigravity/brain/af49e9c5-f482-4aaf-8b9e-f3c70dcc150a/scratch/scoresheet_game3_verify.png").toFile();
            outPng.getParentFile().mkdirs();
            javax.imageio.ImageIO.write(img, "png", outPng);
        }
    }

    @Test
    void multiCategoryPublicRegDuplicatePartnerMatrixBulkActionsAndCustomDrawSeparation() throws Exception {
        var session = registerOrg("workflow-e2e@matcharena.test", "Indore & Ujjain Badminton Org");

        // 1. Create Tournament & categories: MS, MD, XD, WR (Veterans)
        MvcResult tRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"Regional Cup 2026",
                                  "level":"STATE",
                                  "tournamentType":"OPEN",
                                  "venueName":"Nehru Stadium",
                                  "city":"Indore",
                                  "startDate":"2026-12-22",
                                  "endDate":"2026-12-24",
                                  "defaultDrawFormat":"GROUP_TO_KNOCKOUT",
                                  "defaultSeparationMode":"FIRST_ROUND"
                                }"""))
                .andExpect(status().isCreated()).andReturn();
        String tid = objectMapper.readTree(tRes.getResponse().getContentAsString()).get("id").asText();

        String msId = createCategory(session, tid, "Men's Singles", "MS", "SINGLES", "MALE", "OPEN");
        String mdId = createCategory(session, tid, "Men's Doubles", "MD", "DOUBLES", "MALE", "OPEN");
        String wrId = createCategory(session, tid, "Veterans Singles (Age 45+)", "WR", "SINGLES", "MIXED", "WEIGHT_RUNNER");

        // 2. Add custom field 'region' with new guided type EMAIL / TEXT
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/form-fields")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fieldKey":"region",
                                  "label":"Region",
                                  "fieldType":"TEXT",
                                  "required":false
                                }"""))
                .andExpect(status().isCreated());

        // 3. Configure Category-Based Participation Rules Matrix:
        //    Selecting Men's Singles allows Men's Doubles, restricts Veterans Singles, max 2
        mockMvc.perform(put("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registration-rules")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "uniqueIdentityRule":{"enabled":false,"mode":"LEGACY","scope":"CATEGORY","attributeKeys":[],"mandatoryOnRegistration":false,"legacyDuplicateRule":"PLAYER_CATEGORY"},
                                  "categoryLimitRule":{
                                    "enabled":true,
                                    "maxCategoriesPerPlayer":2,
                                    "limitScope":"TOURNAMENT",
                                    "groupMaxLimits":{},
                                    "eligibleCategoryIds":[],
                                    "restrictedCombinations":[],
                                    "perCategoryRules":[
                                      {
                                        "sourceCategoryId":"%s",
                                        "allowedAdditionalCategoryIds":["%s"],
                                        "restrictedCategoryIds":["%s"],
                                        "maxAdditionalCategories":2,
                                        "allowUnlimited":false
                                      }
                                    ]
                                  },
                                  "confirmApply":true,
                                  "resolutionPolicy":"STRICT_VALIDATED"
                                }""".formatted(msId, mdId, wrId)))
                .andExpect(status().isOk());

        // Publish & Open Registration + obtain Public Registration Link Token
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
                .andExpect(status().isOk()).andReturn();
        String regToken = objectMapper.readTree(linksRes.getResponse().getContentAsString()).get(0).get("token").asText();

        // 4. Smart Multi-Category Public Registration:
        //    First verify conflicting pair (MS + WR) is blocked cleanly (409)!
        mockMvc.perform(post("/api/v1/public/links/registration/" + regToken + "/submit-multi")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName":"Karan Mehta",
                                  "email":"karan@indore.test",
                                  "phone":"+91 9811100001",
                                  "gender":"MALE",
                                  "dateOfBirth":"1974-01-10",
                                  "customValues":[{"fieldKey":"region","valueText":"Indore"}],
                                  "categoryEntries":[{"categoryId":"%s"},{"categoryId":"%s"}]
                                }""".formatted(msId, wrId)))
                .andExpect(status().isConflict());

        //    Now submit valid Multi-Category (MS + MD with partner Rohit Verma)
        mockMvc.perform(post("/api/v1/public/links/registration/" + regToken + "/submit-multi")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName":"Karan Mehta",
                                  "email":"karan@indore.test",
                                  "phone":"+91 9811100001",
                                  "gender":"MALE",
                                  "dateOfBirth":"1994-05-12",
                                  "customValues":[{"fieldKey":"region","valueText":"Indore"}],
                                  "categoryEntries":[
                                    {"categoryId":"%s"},
                                    {
                                      "categoryId":"%s",
                                      "partnerFullName":"Rohit Verma",
                                      "partnerEmail":"rohit@indore.test",
                                      "partnerPhone":"+91 9811100002",
                                      "partnerGender":"MALE",
                                      "teamName":"Indore Aces"
                                    }
                                  ]
                                }""".formatted(msId, mdId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.registrations.length()").value(2));

        // 5. Duplicate Partner Detection: Trying to register Rohit Verma in MD with a different player returns exact required message!
        MvcResult dupPartnerRes = mockMvc.perform(post("/api/v1/public/links/registration/" + regToken + "/submit")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId":"%s",
                                  "fullName":"Amit Joshi",
                                  "email":"amit@ujjain.test",
                                  "phone":"+91 9811100003",
                                  "gender":"MALE",
                                  "partnerFullName":"Rohit Verma",
                                  "partnerEmail":"rohit@indore.test",
                                  "partnerPhone":"+91 9811100002",
                                  "partnerGender":"MALE"
                                }""".formatted(mdId)))
                .andExpect(status().isConflict())
                .andReturn();
        assertThat(dupPartnerRes.getResponse().getErrorMessage() + dupPartnerRes.getResponse().getContentAsString())
                .contains("Your details are already included in a Doubles registration with another player. Please contact the tournament organizer if you believe this is incorrect.");

        // 6. Add 3 more MS entrants (1 Indore, 2 Ujjain) to test Custom Draw Separation ('region': Indore -> A, Ujjain -> B)
        registerMsWithRegion(session, tid, msId, "Dev Sharma", "dev@indore.test", "Indore");
        registerMsWithRegion(session, tid, msId, "Nikhil Jain", "nikhil@ujjain.test", "Ujjain");
        registerMsWithRegion(session, tid, msId, "Sagar Tiwari", "sagar@ujjain.test", "Ujjain");

        MvcResult sepPreview = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories/" + msId + "/draws/separation-preview")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "format":"GROUP_TO_KNOCKOUT",
                                  "groupCount":2,
                                  "separationMode":"FIRST_ROUND",
                                  "separationFieldKey":"region",
                                  "separationGroupMap":{"Indore":"A","Ujjain":"B"}
                                }"""))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode spJson = objectMapper.readTree(sepPreview.getResponse().getContentAsString());
        assertThat(spJson.get("previewGroups").get(0).get("participants").toString().toLowerCase()).contains("indore");
        assertThat(spJson.get("previewGroups").get(1).get("participants").toString().toLowerCase()).contains("ujjain");

        MvcResult drawRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories/" + msId + "/draws/generate")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "format":"GROUP_TO_KNOCKOUT",
                                  "groupCount":2,
                                  "separationMode":"FIRST_ROUND",
                                  "separationFieldKey":"region",
                                  "separationGroupMap":{"Indore":"A","Ujjain":"B"},
                                  "randomSeed":99
                                }"""))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode drawGroups = objectMapper.readTree(drawRes.getResponse().getContentAsString()).get("groups");
        assertThat(drawGroups.size()).isEqualTo(2);
        assertThat(drawGroups.get(0).get("members").toString()).contains("Karan Mehta", "Dev Sharma");
        assertThat(drawGroups.get(1).get("members").toString()).contains("Nikhil Jain", "Sagar Tiwari");

        // 7. Bulk Approval & Rejection with partial validation failure (valid MS vs incomplete Doubles partnerWanted)
        MvcResult incompleteDbl = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/manual-with-player")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + mdId + "\",\"fullName\":\"Solo Partner\",\"email\":\"solo@ujjain.test\",\"gender\":\"MALE\",\"partnerWanted\":true}"))
                .andExpect(status().isCreated()).andReturn();
        String incompleteRegId = objectMapper.readTree(incompleteDbl.getResponse().getContentAsString()).get("id").asText();

        MvcResult msRegExtra = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/manual-with-player")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + msId + "\",\"fullName\":\"Harsh Patel\",\"email\":\"harsh@ujjain.test\",\"gender\":\"MALE\"}"))
                .andExpect(status().isCreated()).andReturn();
        String validRegId = objectMapper.readTree(msRegExtra.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/bulk-action")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "action":"APPROVE",
                                  "scope":"SELECTED",
                                  "registrationIds":["%s","%s"]
                                }""".formatted(validRegId, incompleteRegId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.succeeded").value(1))
                .andExpect(jsonPath("$.failed").value(1))
                .andExpect(jsonPath("$.failures[0].registrationId").value(incompleteRegId));

        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/bulk-action")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "action":"REJECT",
                                  "scope":"SELECTED",
                                  "registrationIds":["%s"],
                                  "reason":"Missing confirmed doubles partner"
                                }""".formatted(incompleteRegId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.succeeded").value(1));
    }

    private void registerMsWithRegion(OrgSession s, String tid, String catId, String name, String email, String region) throws Exception {
        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/registrations/manual-with-player")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId":"%s",
                                  "fullName":"%s",
                                  "email":"%s",
                                  "gender":"MALE",
                                  "customValues":[{"fieldKey":"region","valueText":"%s"}]
                                }""".formatted(catId, name, email, region)))
                .andExpect(status().isCreated());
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
                                  "administratorName":"Workflow Admin",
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
