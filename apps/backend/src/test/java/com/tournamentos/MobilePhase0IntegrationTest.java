package com.tournamentos;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
class MobilePhase0IntegrationTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void supportsPublicMobileConfigAssetLinksBearerAuthDeviceTokensAndPreservesCookieCsrf() throws Exception {
        // 1. Public mobile bootstrap endpoints
        mockMvc.perform(get("/api/v1/public/mobile-config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.minSupportedVersionCode", greaterThan(0)))
                .andExpect(jsonPath("$.latestVersionCode", greaterThan(0)))
                .andExpect(jsonPath("$.androidPackageName", is("com.scorebracket.app")));

        mockMvc.perform(get("/.well-known/assetlinks.json"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());

        // 2. Register org + keep browser cookie to verify cookie CSRF stays enforced
        String registerPayload = """
                {
                  "organizationName": "Indore Mobile Shuttle Club",
                  "administratorName": "Aarav Patel",
                  "email": "mobile-owner@shuttle.test",
                  "password": "Password#123",
                  "country": "India",
                  "phone": "+91 9826012345",
                  "acceptTerms": true
                }
                """;

        MvcResult webRegResult = mockMvc.perform(post("/api/v1/auth/register-organization")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerPayload))
                .andExpect(status().isCreated())
                .andReturn();
        Cookie webSessionCookie = webRegResult.getResponse().getCookie("TOS_SESSION");

        // Cookie session without CSRF token MUST still be rejected with 403
        mockMvc.perform(post("/api/v1/organizations")
                        .cookie(webSessionCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Blocked No CSRF\",\"country\":\"India\"}"))
                .andExpect(status().isForbidden());

        // 3. Mobile Bearer login issues token without TOS_SESSION cookie
        MvcResult mobileLoginResult = mockMvc.perform(post("/api/v1/auth/mobile/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"mobile-owner@shuttle.test\",\"password\":\"Password#123\",\"rememberMe\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tokenType", is("Bearer")))
                .andExpect(jsonPath("$.expiresInSeconds", greaterThan(86400)))
                .andExpect(jsonPath("$.user.roleCode", is("ORG_OWNER")))
                .andReturn();
        assertNull(mobileLoginResult.getResponse().getCookie("TOS_SESSION"));

        JsonNode loginJson = objectMapper.readTree(mobileLoginResult.getResponse().getContentAsString());
        String accessToken = loginJson.get("accessToken").asText();

        // 4. Bearer token authenticates GET and mutating POST without CSRF cookie
        mockMvc.perform(get("/api/v1/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email", is("mobile-owner@shuttle.test")));

        mockMvc.perform(post("/api/v1/organizations")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Indore Mobile Second Org\",\"country\":\"India\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name", is("Indore Mobile Second Org")));

        // 5. FCM device token registration, masked listing & unregistration
        mockMvc.perform(post("/api/v1/users/me/device-tokens")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"fcm_token_android_demo_987654\",\"platform\":\"ANDROID\",\"appVersion\":\"1.0.0\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.platform", is("ANDROID")))
                .andExpect(jsonPath("$.maskedToken", containsString("987654")))
                .andExpect(jsonPath("$.active", is(true)));

        mockMvc.perform(get("/api/v1/users/me/device-tokens")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));

        mockMvc.perform(delete("/api/v1/users/me/device-tokens")
                        .param("token", "fcm_token_android_demo_987654")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/users/me/device-tokens")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        // 6. Token refresh rotates session; old token is revoked; mobile logout revokes new token
        MvcResult refreshResult = mockMvc.perform(post("/api/v1/auth/mobile/refresh")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tokenType", is("Bearer")))
                .andReturn();

        String rotatedToken = objectMapper.readTree(refreshResult.getResponse().getContentAsString())
                .get("accessToken").asText();

        mockMvc.perform(get("/api/v1/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + rotatedToken))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/auth/mobile/logout")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + rotatedToken))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + rotatedToken))
                .andExpect(status().isUnauthorized());
    }
}
