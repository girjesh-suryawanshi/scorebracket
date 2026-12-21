package com.tournamentos;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockCookie;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.UUID;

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
class ProductEnhancementsIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void enforcesWeightRunnerAgeOver45SupportsFreeCategoriesAndRedeemsMarketingCoupons() throws Exception {
        var actor = registerOrg("promo-club@shuttle.test", "Promo Explore Badminton Club");
        MockCookie superAdmin = createAndLoginPlatformAdmin("mktg-admin@shuttle.test");

        // 1. Non-admin cannot create or list marketing coupons
        mockMvc.perform(get("/api/v1/admin/coupons").cookie(actor.cookie())).andExpect(status().isForbidden());

        // 2. Super Admin creates explicit FREE_100 coupon + auto-generated percentage coupon
        mockMvc.perform(post("/api/v1/admin/coupons")
                        .cookie(superAdmin).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "code": "LAUNCH100",
                                  "title": "Free Launch Exploration Offer",
                                  "description": "100% free Pro subscription and entry waivers",
                                  "scope": "ALL",
                                  "discountType": "FREE_100",
                                  "discountValue": 100,
                                  "maxRedemptions": 50
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value("LAUNCH100"))
                .andExpect(jsonPath("$.discountType").value("FREE_100"));

        MvcResult autoRes = mockMvc.perform(post("/api/v1/admin/coupons")
                        .cookie(superAdmin).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Auto Promo 25%\",\"scope\":\"SUBSCRIPTION\",\"discountType\":\"PERCENT\",\"discountValue\":25}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value(org.hamcrest.Matchers.startsWith("TOS-")))
                .andReturn();
        String autoCode = objectMapper.readTree(autoRes.getResponse().getContentAsString()).get("code").asText();
        assertThat(autoCode).hasSizeGreaterThanOrEqualTo(6);

        // 3. Organizer validates coupon & activates Paid Pro tier completely FREE using LAUNCH100
        mockMvc.perform(post("/api/v1/organizations/" + actor.orgId() + "/subscription/validate-coupon")
                        .cookie(actor.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"planCode\":\"DEV_PRO\",\"couponCode\":\"LAUNCH100\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.finalAmountMinor").value(0))
                .andExpect(jsonPath("$.discountMinor").value(299900));

        mockMvc.perform(post("/api/v1/organizations/" + actor.orgId() + "/subscription/change-plan")
                        .cookie(actor.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"planCode\":\"DEV_PRO\",\"couponCode\":\"LAUNCH100\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.plan.code").value("DEV_PRO"));

        mockMvc.perform(get("/api/v1/organizations/" + actor.orgId() + "/subscription/invoices").cookie(actor.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].amountMinor").value(0))
                .andExpect(jsonPath("$[0].status").value("PAID"));

        // 4. Create Tournament with:
        //    (a) Free Category (entryFeeMinor = 0)
        //    (b) Weight Runner Category (WR / WEIGHT_RUNNER -> strict age > 45)
        //    (c) Paid Category (500 INR -> waived by coupon!)
        MvcResult tRes = mockMvc.perform(post("/api/v1/organizations/" + actor.orgId() + "/tournaments")
                        .cookie(actor.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Veterans & Free Open\",\"level\":\"CLUB\",\"venueName\":\"Center Court\",\"startDate\":\"2026-12-20\",\"endDate\":\"2026-12-22\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String tid = objectMapper.readTree(tRes.getResponse().getContentAsString()).get("id").asText();

        String freeCatId = createCat(actor, tid, "Free Community Singles", "MS", "OPEN", 0);
        String wrCatId = createCat(actor, tid, "Weight Runner (45+)", "WR", "WEIGHT_RUNNER", 0);
        String paidCatId = createCat(actor, tid, "Paid Open Singles", "MS", "OPEN", 50000);

        String pYoungId = createPlayer(actor, "Young Player", "1990-05-10");   // age 36 (<= 45)
        String pExact45Id = createPlayer(actor, "Age 45 Boundary", "1981-01-01"); // age 45 (NOT > 45)
        String pSeniorId = createPlayer(actor, "Veteran Runner", "1975-03-15"); // age 51 (> 45)
        String pNoDobId = createPlayer(actor, "No DOB Player", null);

        // Weight Runner age > 45 gate checks
        mockMvc.perform(post("/api/v1/organizations/" + actor.orgId() + "/tournaments/" + tid + "/registrations")
                        .cookie(actor.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + wrCatId + "\",\"playerId\":\"" + pNoDobId + "\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/organizations/" + actor.orgId() + "/tournaments/" + tid + "/registrations")
                        .cookie(actor.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + wrCatId + "\",\"playerId\":\"" + pYoungId + "\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/organizations/" + actor.orgId() + "/tournaments/" + tid + "/registrations")
                        .cookie(actor.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + wrCatId + "\",\"playerId\":\"" + pExact45Id + "\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/organizations/" + actor.orgId() + "/tournaments/" + tid + "/registrations")
                        .cookie(actor.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + wrCatId + "\",\"playerId\":\"" + pSeniorId + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("APPROVED"))
                .andExpect(jsonPath("$.paymentStatus").value("NOT_REQUIRED"));

        // Free category auto-approved without payment
        mockMvc.perform(post("/api/v1/organizations/" + actor.orgId() + "/tournaments/" + tid + "/registrations")
                        .cookie(actor.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + freeCatId + "\",\"playerId\":\"" + pYoungId + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("APPROVED"))
                .andExpect(jsonPath("$.paymentStatus").value("NOT_REQUIRED"));

        // Paid category waived 100% by marketing coupon LAUNCH100
        mockMvc.perform(post("/api/v1/organizations/" + actor.orgId() + "/tournaments/" + tid + "/registrations")
                        .cookie(actor.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + paidCatId + "\",\"playerId\":\"" + pYoungId + "\",\"couponCode\":\"LAUNCH100\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("APPROVED"))
                .andExpect(jsonPath("$.paymentStatus").value("WAIVED_BY_COUPON"));

        // 5. Tournament lifecycle reopen registration after accidental REGISTRATION_CLOSED
        mockMvc.perform(post("/api/v1/organizations/" + actor.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(actor.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"PUBLISHED\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/organizations/" + actor.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(actor.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"REGISTRATION_OPEN\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/organizations/" + actor.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(actor.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"REGISTRATION_CLOSED\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/organizations/" + actor.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(actor.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"REGISTRATION_OPEN\",\"reason\":\"Closed accidentally\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REGISTRATION_OPEN"));
    }

    private String createCat(OrgActor org, String tid, String name, String disc, String ageGroup, long feeMinor) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/tournaments/" + tid + "/categories")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "%s",
                                  "discipline": "%s",
                                  "matchFormat": "SINGLES",
                                  "gender": "MIXED",
                                  "ageGroup": "%s",
                                  "maxEntries": 16,
                                  "entryFeeMinor": %d
                                }
                                """.formatted(name, disc, ageGroup, feeMinor)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText();
    }

    private String createPlayer(OrgActor org, String fullName, String dob) throws Exception {
        String dobJson = dob == null ? "null" : ("\"" + dob + "\"");
        MvcResult res = mockMvc.perform(post("/api/v1/organizations/" + org.orgId() + "/players")
                        .cookie(org.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"" + fullName + "\",\"gender\":\"MALE\",\"dateOfBirth\":" + dobJson + "}"))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText();
    }

    private MockCookie createAndLoginPlatformAdmin(String email) throws Exception {
        jdbc.update("""
                INSERT INTO users (id, email, password_hash, full_name, phone, email_verified_at, is_platform_admin, status, created_at, updated_at)
                VALUES (?, ?, ?, 'Marketing Admin', '+91-9999900099', NOW(), TRUE, 'ACTIVE', NOW(), NOW())
                """, UUID.randomUUID(), email, passwordEncoder.encode("StrongPass#2026"));
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"StrongPass#2026\",\"rememberMe\":false}"))
                .andExpect(status().isOk())
                .andReturn();
        MockCookie session = (MockCookie) res.getResponse().getCookie("TOS_SESSION");
        assertThat(session).isNotNull();
        return session;
    }

    private record OrgActor(String orgId, MockCookie cookie) {}

    private OrgActor registerOrg(String email, String orgName) throws Exception {
        String body = """
                {
                  "organizationName": "%s",
                  "administratorName": "Owner",
                  "email": "%s",
                  "password": "StrongPassword#123",
                  "country": "India",
                  "phone": "+91-9811111111",
                  "acceptTerms": true
                }
                """.formatted(orgName, email);
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register-organization")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        MockCookie session = (MockCookie) res.getResponse().getCookie("TOS_SESSION");
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString());
        return new OrgActor(json.get("activeOrganization").get("id").asText(), session);
    }
}
