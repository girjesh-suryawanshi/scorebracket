package com.tournamentos;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.nio.charset.StandardCharsets;

import static org.hamcrest.Matchers.is;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
class AuthIntegrationTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void registersOrganizationVerifiesEmailOnboardsAndUploadsLogo() throws Exception {
        String registerPayload = """
                {
                  "organizationName": "Pune Badminton Association",
                  "administratorName": "Girjesh Suryawanshi",
                  "email": "owner@pbadminton.test",
                  "password": "Password#123",
                  "country": "India",
                  "phone": "+91 9876543210",
                  "acceptTerms": true
                }
                """;

        MvcResult regResult = mockMvc.perform(post("/api/v1/auth/register-organization")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerPayload))
                .andExpect(status().isCreated())
                .andExpect(cookie().exists("TOS_SESSION"))
                .andExpect(jsonPath("$.roleCode", is("ORG_OWNER")))
                .andExpect(jsonPath("$.emailVerified", is(false)))
                .andReturn();

        Cookie sessionCookie = regResult.getResponse().getCookie("TOS_SESSION");
        if (regResult.getResponse().getHeader("X-Dev-Verification-Token") == null) {
            throw new AssertionError("Expected X-Dev-Verification-Token header");
        }
        JsonNode body = objectMapper.readTree(regResult.getResponse().getContentAsString());
        String orgId = body.get("activeOrganization").get("id").asText();

        // Duplicate registration rejected
        mockMvc.perform(post("/api/v1/auth/register-organization")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerPayload))
                .andExpect(status().isConflict());

        // Resend verification issues a fresh token for unverified accounts
        MvcResult resendRes = mockMvc.perform(post("/api/v1/auth/resend-verification")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"owner@pbadminton.test\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("SENT")))
                .andReturn();
        String resentToken = objectMapper.readTree(resendRes.getResponse().getContentAsString()).get("devToken").asText();

        // Single-use email verification using resent token
        mockMvc.perform(post("/api/v1/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + resentToken + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("VERIFIED")));

        // Reusing verification token fails
        mockMvc.perform(post("/api/v1/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + resentToken + "\"}"))
                .andExpect(status().isBadRequest());

        // /me reflects verified status
        mockMvc.perform(get("/api/v1/auth/me").cookie(sessionCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.emailVerified", is(true)));

        // Onboarding requires CSRF token
        String onboardingPayload = """
                {
                  "orgType": "ASSOCIATION",
                  "timezone": "Asia/Kolkata",
                  "contactEmail": "contact@pbadminton.test",
                  "contactPhone": "+91 9876543210"
                }
                """;
        mockMvc.perform(post("/api/v1/organizations/" + orgId + "/onboarding")
                        .cookie(sessionCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(onboardingPayload))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/organizations/" + orgId + "/onboarding")
                        .cookie(sessionCookie)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(onboardingPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orgType", is("ASSOCIATION")));

        // Spoofed PNG rejected by magic byte check
        MockMultipartFile spoofed = new MockMultipartFile(
                "file", "bad.png", "image/png", "<html>not-a-png</html>".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/v1/organizations/" + orgId + "/logo")
                        .file(spoofed)
                        .cookie(sessionCookie)
                        .with(csrf()))
                .andExpect(status().isBadRequest());

        // Valid PNG magic bytes accepted
        byte[] validPng = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};
        MockMultipartFile realPng = new MockMultipartFile("file", "logo.png", "image/png", validPng);
        mockMvc.perform(multipart("/api/v1/organizations/" + orgId + "/logo")
                        .file(realPng)
                        .cookie(sessionCookie)
                        .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.logoAssetId").isNotEmpty());
    }

    @Test
    void passwordResetRevokesExistingSessionsAndAllowsNewLogin() throws Exception {
        String registerPayload = """
                {
                  "organizationName": "Shuttle Club",
                  "administratorName": "Aditi Sawant",
                  "email": "aditi@shuttleclub.test",
                  "password": "Initial#123",
                  "country": "India",
                  "phone": "+91 9000011111",
                  "acceptTerms": true
                }
                """;

        MvcResult reg = mockMvc.perform(post("/api/v1/auth/register-organization")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerPayload))
                .andExpect(status().isCreated())
                .andReturn();
        Cookie oldSession = reg.getResponse().getCookie("TOS_SESSION");

        MvcResult forgot = mockMvc.perform(post("/api/v1/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"aditi@shuttleclub.test\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String resetToken = objectMapper.readTree(forgot.getResponse().getContentAsString()).get("devToken").asText();

        mockMvc.perform(post("/api/v1/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + resetToken + "\",\"newPassword\":\"Updated#456\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("RESET")));

        // Old session revoked
        mockMvc.perform(get("/api/v1/auth/me").cookie(oldSession))
                .andExpect(status().isUnauthorized());

        // Login with new password succeeds
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"aditi@shuttleclub.test\",\"password\":\"Updated#456\",\"rememberMe\":false}"))
                .andExpect(status().isOk())
                .andExpect(cookie().exists("TOS_SESSION"));
    }
}
