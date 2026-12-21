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

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
class RegistrationIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void enforcesConcurrentCapacityLockingWaitlistPromotionMinorConsentFormulaSanitizationAndDoubles() throws Exception {
        var session = registerOrg("reg-owner@shuttle.test", "Shuttlers Academy");
        String tournamentId = createTournament(session);

        // Free category with maxEntries = 2 (waitlist enabled)
        String msCatId = createCategory(session, tournamentId, "Men's Singles", "MS", "SINGLES", "MALE", 2, 0);
        // Paid doubles category
        String mdCatId = createCategory(session, tournamentId, "Men's Doubles", "MD", "DOUBLES", "MALE", 4, 50000);

        // Bulk CSV import with formula injection + XSS row rejected alongside valid rows
        String csv = "full_name,email,phone,gender,club_name\n"
                + "=CMD|'/c calc'!A0,evil@shuttle.test,+919000000001,MALE,Evil\n"
                + "<script>alert(1)</script>,xss@shuttle.test,+919000000002,MALE,Club\n"
                + "Aarav Sharma,aarav@shuttle.test,+919000000003,MALE,Pune Club\n"
                + "Rohan Kulkarni,rohan@shuttle.test,+919000000004,MALE,Pune Club\n";
        MockMultipartFile file = new MockMultipartFile("file", "players.csv", "text/csv", csv.getBytes(StandardCharsets.UTF_8));
        MvcResult previewRes = mockMvc.perform(multipart("/api/v1/organizations/" + session.orgId() + "/players/import/preview")
                        .file(file).cookie(session.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode preview = objectMapper.readTree(previewRes.getResponse().getContentAsString());
        assertThat(preview.get("validRows").asInt()).isEqualTo(2);
        assertThat(preview.get("errorRows").asInt()).isEqualTo(2);

        mockMvc.perform(multipart("/api/v1/organizations/" + session.orgId() + "/players/import/commit")
                        .file(file).cookie(session.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.validRows").value(2));

        // Create minor player WITHOUT guardian consent -> registration rejected (400)
        String minorId = createPlayer(session, "Kabir Minor", "minor@shuttle.test", "MALE", "2012-05-01");
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tournamentId + "/registrations")
                        .cookie(session.cookie()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + msCatId + "\",\"playerId\":\"" + minorId + "\"}"))
                .andExpect(status().isBadRequest());

        // Record guardian consent -> now minor can register
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/players/" + minorId + "/consent")
                        .cookie(session.cookie()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"guardianName\":\"Meera Minor\",\"guardianPhone\":\"+91 9811111111\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.guardianConsentRecorded").value(true));

        // Fill 1 of 2 seats with minorId, leaving 1 seat left
        MvcResult seat1Res = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tournamentId + "/registrations")
                        .cookie(session.cookie()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + msCatId + "\",\"playerId\":\"" + minorId + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("APPROVED"))
                .andReturn();
        String seat1RegId = objectMapper.readTree(seat1Res.getResponse().getContentAsString()).get("id").asText();

        // Duplicate entry same category rejected (409)
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tournamentId + "/registrations")
                        .cookie(session.cookie()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + msCatId + "\",\"playerId\":\"" + minorId + "\"}"))
                .andExpect(status().isConflict());

        // 10 parallel requests compete for 1 remaining seat -> exact 1 APPROVED, 9 WAITLISTED
        List<String> racers = new ArrayList<>();
        for (int i = 0; i < 10; i++) {
            racers.add(createPlayer(session, "Racer " + i, "racer" + i + "@shuttle.test", "MALE", "1999-01-01"));
        }

        ExecutorService pool = Executors.newFixedThreadPool(10);
        CountDownLatch gate = new CountDownLatch(1);
        List<Callable<String>> tasks = racers.stream().map(pid -> (Callable<String>) () -> {
            gate.await();
            MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tournamentId + "/registrations")
                            .cookie(session.cookie()).with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"categoryId\":\"" + msCatId + "\",\"playerId\":\"" + pid + "\"}"))
                    .andReturn();
            return objectMapper.readTree(r.getResponse().getContentAsString()).get("status").asText();
        }).toList();
        List<Future<String>> futures = new ArrayList<>();
        for (Callable<String> t : tasks) {
            futures.add(pool.submit(t));
        }
        gate.countDown();

        int approvedCount = 0;
        int waitlistedCount = 0;
        for (Future<String> f : futures) {
            String st = f.get();
            if ("APPROVED".equals(st)) approvedCount++;
            else if ("WAITLISTED".equals(st)) waitlistedCount++;
        }
        pool.shutdown();
        assertThat(approvedCount).isEqualTo(1);
        assertThat(waitlistedCount).isEqualTo(9);

        // Withdraw seat1 -> earliest waitlist automatically promoted to APPROVED (since free)
        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tournamentId + "/registrations/" + seat1RegId + "/withdraw")
                        .cookie(session.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("WITHDRAWN"));

        MvcResult listAfterRes = mockMvc.perform(get("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tournamentId + "/registrations?status=APPROVED")
                        .cookie(session.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(objectMapper.readTree(listAfterRes.getResponse().getContentAsString()).size()).isEqualTo(2);

        // Doubles pair with pending partner confirmation
        MvcResult doublesRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tournamentId + "/registrations")
                        .cookie(session.cookie()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + mdCatId + "\",\"playerId\":\"" + racers.get(0) + "\",\"partnerPlayerId\":\"" + racers.get(1) + "\",\"autoConfirmPartner\":false}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.partnershipStatus").value("PENDING_PARTNER"))
                .andExpect(jsonPath("$.status").value("RESERVED"))
                .andReturn();
        String doublesId = objectMapper.readTree(doublesRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tournamentId + "/registrations/" + doublesId + "/confirm-partner")
                        .cookie(session.cookie()).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.partnershipStatus").value("CONFIRMED"));
    }

    private OrgSession registerOrg(String email, String orgName) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register-organization")
                        .with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizationName":"%s","administratorName":"Director","email":"%s",
                                  "password":"StrongPassword#99","country":"India","phone":"+91 9876543210","acceptTerms":true
                                }""".formatted(orgName, email)))
                .andExpect(status().isCreated()).andReturn();
        MockCookie cookie = new MockCookie("TOS_SESSION", res.getResponse().getCookie("TOS_SESSION").getValue());
        String orgId = objectMapper.readTree(res.getResponse().getContentAsString()).get("activeOrganization").get("id").asText();
        return new OrgSession(orgId, cookie);
    }

    private String createTournament(OrgSession s) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Open Cup\",\"level\":\"CLUB\",\"venueName\":\"Arena\",\"startDate\":\"2026-12-10\",\"endDate\":\"2026-12-12\"}"))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private String createCategory(OrgSession s, String tid, String name, String disc, String fmt, String gender, int max, long fee) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/categories")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"%s","discipline":"%s","matchFormat":"%s","gender":"%s","ageGroup":"OPEN","maxEntries":%d,"entryFeeMinor":%d}
                                """.formatted(name, disc, fmt, gender, max, fee)))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private String createPlayer(OrgSession s, String name, String email, String gender, String dob) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/players")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"%s","email":"%s","gender":"%s","dateOfBirth":"%s"}
                                """.formatted(name, email, gender, dob)))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private record OrgSession(String orgId, MockCookie cookie) {}
}
