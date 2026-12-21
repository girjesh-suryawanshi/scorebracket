package com.tournamentos;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tournamentos.payments.HmacRazorpayGatewayProvider;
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
class PaymentIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private HmacRazorpayGatewayProvider gatewayProvider;

    @Test
    void enforcesHmacSignaturesWebhookIdempotencyRefundCapsAndDomainLedgerIsolation() throws Exception {
        var session = registerOrg("pay-owner@shuttle.test", "Ace Shutters");

        // Setup tournament + paid category + registration (RESERVED)
        MvcResult tRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Pay Open\",\"level\":\"CLUB\",\"venueName\":\"Hall\",\"startDate\":\"2026-12-10\",\"endDate\":\"2026-12-12\"}"))
                .andExpect(status().isCreated()).andReturn();
        String tid = objectMapper.readTree(tRes.getResponse().getContentAsString()).get("id").asText();

        MvcResult cRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/categories")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"MS\",\"discipline\":\"MS\",\"matchFormat\":\"SINGLES\",\"gender\":\"MALE\",\"ageGroup\":\"OPEN\",\"maxEntries\":16,\"entryFeeMinor\":50000}"))
                .andExpect(status().isCreated()).andReturn();
        String cid = objectMapper.readTree(cRes.getResponse().getContentAsString()).get("id").asText();

        MvcResult pRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/players")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"=PayPlayer\",\"email\":\"p1@shuttle.test\",\"gender\":\"MALE\"}"))
                .andExpect(status().isCreated()).andReturn();
        String pid = objectMapper.readTree(pRes.getResponse().getContentAsString()).get("id").asText();

        MvcResult rRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + cid + "\",\"playerId\":\"" + pid + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("RESERVED"))
                .andReturn();
        String regId = objectMapper.readTree(rRes.getResponse().getContentAsString()).get("id").asText();

        // Create entry fee order (amount read strictly from DB category = 50000)
        MvcResult ordRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/payments/entry-fee-orders")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"registrationId\":\"" + regId + "\",\"payerName\":\"=FormulaName\",\"payerEmail\":\"p1@shuttle.test\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amountMinor").value(50000))
                .andReturn();
        JsonNode ord = objectMapper.readTree(ordRes.getResponse().getContentAsString());
        String orderId = ord.get("id").asText();
        String gwOrderId = ord.get("gatewayOrderId").asText();

        // Tampered checkout signature rejected (400)
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/payments/orders/" + orderId + "/verify")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"gatewayPaymentId\":\"pay_fake\",\"signature\":\"bad_sig\"}"))
                .andExpect(status().isBadRequest());

        // Invalid webhook signature rejected (401)
        String webhookPayload = """
                {
                  "id":"evt_test_001",
                  "event":"payment.captured",
                  "payload":{"payment":{"entity":{"id":"pay_rzp_001","order_id":"%s","method":"upi"}}}
                }
                """.formatted(gwOrderId);
        mockMvc.perform(post("/api/v1/webhooks/razorpay")
                        .header("X-Razorpay-Signature", "tampered")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(webhookPayload))
                .andExpect(status().isUnauthorized());

        // Valid webhook signature processes payment -> registration APPROVED & PAID
        String validWebhookSig = gatewayProvider.signWebhookForDevTest(webhookPayload);
        mockMvc.perform(post("/api/v1/webhooks/razorpay")
                        .header("X-Razorpay-Signature", validWebhookSig)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(webhookPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PROCESSED"));

        // Duplicate webhook replay -> idempotent ALREADY_PROCESSED (no double ledger entry)
        mockMvc.perform(post("/api/v1/webhooks/razorpay")
                        .header("X-Razorpay-Signature", validWebhookSig)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(webhookPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ALREADY_PROCESSED"));

        mockMvc.perform(get("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/registrations/" + regId)
                        .cookie(session.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paymentStatus").value("PAID"))
                .andExpect(jsonPath("$.status").value("APPROVED"));

        // Over-refund (> 50000) rejected
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/payments/orders/" + orderId + "/refund")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amountMinor\":60000,\"reason\":\"Over refund test\"}"))
                .andExpect(status().isBadRequest());

        // Partial refund succeeds and net ENTRY_FEE ledger = 30000, SUBSCRIPTION ledger = 0
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/payments/orders/" + orderId + "/refund")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amountMinor\":20000,\"reason\":\"Category withdrawal adjustment\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.amountMinor").value(20000));

        MvcResult dashRes = mockMvc.perform(get("/api/v1/organizations/" + session.orgId() + "/payments")
                        .cookie(session.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode dash = objectMapper.readTree(dashRes.getResponse().getContentAsString());
        assertThat(dash.get("entryFeeNetMinor").asLong()).isEqualTo(30000L);
        assertThat(dash.get("subscriptionNetMinor").asLong()).isZero();

        // Formula-safe CSV export prefixes dangerous leading '=' with apostrophe
        MvcResult csvRes = mockMvc.perform(get("/api/v1/organizations/" + session.orgId() + "/payments/export.csv")
                        .cookie(session.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(csvRes.getResponse().getContentAsString()).contains("\"'=FormulaName\"");
    }

    private OrgSession registerOrg(String email, String orgName) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register-organization")
                        .with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizationName":"%s","administratorName":"Finance","email":"%s",
                                  "password":"StrongPassword#99","country":"India","phone":"+91 9876543210","acceptTerms":true
                                }""".formatted(orgName, email)))
                .andExpect(status().isCreated()).andReturn();
        MockCookie cookie = new MockCookie("TOS_SESSION", res.getResponse().getCookie("TOS_SESSION").getValue());
        String orgId = objectMapper.readTree(res.getResponse().getContentAsString()).get("activeOrganization").get("id").asText();
        return new OrgSession(orgId, cookie);
    }

    private record OrgSession(String orgId, MockCookie cookie) {}
}
