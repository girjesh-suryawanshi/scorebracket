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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
class PublicPortalIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void blocksDraftExposureMasksPiiSupportsPublicRegistrationPaymentAndPlayerLookup() throws Exception {
        var s = registerOrg("portal-owner@shuttle.test", "Public Shuttle Club");
        MvcResult tRes = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Pune Public Open\",\"level\":\"DISTRICT\",\"venueName\":\"Arena\",\"city\":\"Pune\",\"startDate\":\"2026-12-10\",\"endDate\":\"2026-12-12\"}"))
                .andExpect(status().isCreated()).andReturn();
        JsonNode tNode = objectMapper.readTree(tRes.getResponse().getContentAsString());
        String tid = tNode.get("id").asText();
        String slug = tNode.get("slug").asText();

        // While tournament is DRAFT, public endpoint MUST return 404!
        mockMvc.perform(get("/api/v1/public/tournaments/" + slug))
                .andExpect(status().isNotFound());

        // Add paid Men's Singles category & publish tournament
        MvcResult cRes = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/categories")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Men's Singles\",\"discipline\":\"MS\",\"matchFormat\":\"SINGLES\",\"gender\":\"MALE\",\"ageGroup\":\"OPEN\",\"drawFormat\":\"KNOCKOUT\",\"maxEntries\":16,\"entryFeeMinor\":50000}"))
                .andExpect(status().isCreated()).andReturn();
        String cid = objectMapper.readTree(cRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/transition")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"PUBLISHED\"}"))
                .andExpect(status().isOk());

        // Now published tournament is visible publicly
        mockMvc.perform(get("/api/v1/public/tournaments/" + slug))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Pune Public Open"));

        // Public self-registration creates RESERVED entry + Razorpay order
        MvcResult regRes = mockMvc.perform(post("/api/v1/public/tournaments/" + slug + "/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId":"%s",
                                  "fullName":"Public Player One",
                                  "email":"pubplayer@shuttle.test",
                                  "phone":"+919800000001",
                                  "gender":"MALE",
                                  "clubName":"Pune Smashers"
                                }""".formatted(cid)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESERVED"))
                .andReturn();
        JsonNode regNode = objectMapper.readTree(regRes.getResponse().getContentAsString());
        String regCode = regNode.get("registrationCode").asText();
        String orderId = regNode.get("paymentOrderId").asText();

        // Fetch sandbox signature & confirm checkout publicly -> auto-approves registration!
        MvcResult sigRes = mockMvc.perform(get("/api/v1/public/tournaments/" + slug + "/checkout/" + orderId + "/sandbox-signature?gatewayPaymentId=pay_pub_1"))
                .andExpect(status().isOk()).andReturn();
        String sig = objectMapper.readTree(sigRes.getResponse().getContentAsString()).get("signature").asText();

        mockMvc.perform(post("/api/v1/public/tournaments/" + slug + "/checkout/" + orderId + "/confirm")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"gatewayPaymentId\":\"pay_pub_1\",\"signature\":\"" + sig + "\",\"paymentMethod\":\"UPI\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PAID"));

        // Register second player free or admin side & generate/publish draw -> verify NO phone/email PII in public draws
        MvcResult p2Res = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/players")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Secret Email Guy\",\"email\":\"secret-pii@shuttle.test\",\"phone\":\"+919999988888\",\"gender\":\"MALE\"}"))
                .andExpect(status().isCreated()).andReturn();
        String p2Id = objectMapper.readTree(p2Res.getResponse().getContentAsString()).get("id").asText();
        MvcResult r2 = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/registrations")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + cid + "\",\"playerId\":\"" + p2Id + "\"}"))
                .andExpect(status().isCreated()).andReturn();
        String r2Id = objectMapper.readTree(r2.getResponse().getContentAsString()).get("id").asText();
        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/registrations/" + r2Id + "/approve")
                        .cookie(s.cookie()).with(csrf()))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/categories/" + cid + "/draws/generate")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"format\":\"KNOCKOUT\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/categories/" + cid + "/draws/publish")
                        .cookie(s.cookie()).with(csrf()))
                .andExpect(status().isOk());

        MvcResult pubDraw = mockMvc.perform(get("/api/v1/public/tournaments/" + slug + "/draws"))
                .andExpect(status().isOk()).andReturn();
        String body = pubDraw.getResponse().getContentAsString();
        assertThat(body).contains("Secret Email Guy");
        assertThat(body).doesNotContain("secret-pii@shuttle.test");
        assertThat(body).doesNotContain("+919999988888");

        // Player portal lookup matches only when code + email match
        mockMvc.perform(get("/api/v1/public/player/portal?registrationCode=" + regCode + "&email=wrong@shuttle.test"))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/public/player/portal?registrationCode=" + regCode + "&email=pubplayer@shuttle.test"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));
    }

    private record Session(MockCookie cookie, String orgId) {}

    private Session registerOrg(String email, String orgName) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/auth/register-organization").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizationName":"%s","administratorName":"Portal Owner","email":"%s",
                                  "password":"StrongPassword#99","country":"India","phone":"+91 9876543210","acceptTerms":true
                                }""".formatted(orgName, email)))
                .andExpect(status().isCreated()).andReturn();
        return new Session(new MockCookie("TOS_SESSION", r.getResponse().getCookie("TOS_SESSION").getValue()),
                objectMapper.readTree(r.getResponse().getContentAsString()).get("activeOrganization").get("id").asText());
    }
}
