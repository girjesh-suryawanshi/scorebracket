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

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
class SchedulingIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void enforcesGistCourtDoubleBookingPlayerMultiCategoryOverlapAndZeroConflictAutoSchedule() throws Exception {
        var session = registerOrg("sched-owner@shuttle.test", "Court Ops Club");
        String tid = createTournament(session);

        // Create Venue + 2 Courts
        MvcResult vRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/venues")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Balewadi Arena\",\"city\":\"Pune\",\"primary\":true}"))
                .andExpect(status().isOk()).andReturn();
        String vid = objectMapper.readTree(vRes.getResponse().getContentAsString()).get("id").asText();

        String court1 = createCourt(session, vid, "Court 1", 1);
        String court2 = createCourt(session, vid, "Court 2", 2);

        // Create 4 Players; Player P1 enters BOTH Men's Singles AND Mixed Doubles!
        List<String> players = new ArrayList<>();
        for (int i = 1; i <= 4; i++) {
            players.add(createPlayer(session, "Sched Player " + i, "sp" + i + "@sched.test", i <= 2 ? "MALE" : "FEMALE"));
        }

        String msCat = createCategory(session, tid, "Men's Singles", "MS", "SINGLES");
        String xdCat = createCategory(session, tid, "Mixed Doubles", "XD", "DOUBLES");

        // MS: P1 vs P2
        registerApprovedSingles(session, tid, msCat, players.get(0));
        registerApprovedSingles(session, tid, msCat, players.get(1));

        // XD: Pair(P1, P3) vs Pair(P2, P4)
        registerApprovedDoubles(session, tid, xdCat, players.get(0), players.get(2));
        registerApprovedDoubles(session, tid, xdCat, players.get(1), players.get(3));

        JsonNode msDraw = generateDraw(session, tid, msCat);
        JsonNode xdDraw = generateDraw(session, tid, xdCat);
        String msMatchId = msDraw.get("matches").get(0).get("id").asText();
        String xdMatchId = xdDraw.get("matches").get(0).get("id").asText();

        // Test 1: Same player across MS & XD at overlapping time on Court 2 -> 409 Conflict!
        mockMvc.perform(put("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/schedules/matches/" + msMatchId)
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"courtId\":\"" + court1 + "\",\"scheduledStart\":\"2026-12-10T09:00:00Z\",\"scheduledEnd\":\"2026-12-10T09:45:00Z\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/schedules/matches/" + xdMatchId)
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"courtId\":\"" + court2 + "\",\"scheduledStart\":\"2026-12-10T09:15:00Z\",\"scheduledEnd\":\"2026-12-10T10:00:00Z\"}"))
                .andExpect(status().isConflict());

        // Test 2: Clear & Auto-Schedule cleanly -> 2/2 scheduled with 0 conflicts, then Publish succeeds!
        MvcResult autoRes = mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/schedules/auto")
                        .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"startDate\":\"2026-12-10\",\"rescheduleAll\":true}"))
                .andExpect(status().isOk()).andReturn();
        JsonNode board = objectMapper.readTree(autoRes.getResponse().getContentAsString());
        assertThat(board.get("scheduledMatches").asInt()).isEqualTo(2);
        assertThat(board.get("conflicts").size()).isEqualTo(0);

        mockMvc.perform(post("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/schedules/publish")
                        .cookie(session.cookie()).with(csrf()))
                .andExpect(status().isOk());

        // Test 3: Concurrent court booking race on 2 non-overlapping-player matches -> GiST exclusion yields one 200 and one 409!
        String wsCat = createCategory(session, tid, "Women's Singles", "WS", "SINGLES");
        registerApprovedSingles(session, tid, wsCat, players.get(2));
        registerApprovedSingles(session, tid, wsCat, players.get(3));
        String wsMatchId = generateDraw(session, tid, wsCat).get("matches").get(0).get("id").asText();

        String altCat = createCategory(session, tid, "Veteran Singles", "VS", "SINGLES");
        String p5 = createPlayer(session, "Vet One", "v1@sched.test", "MALE");
        String p6 = createPlayer(session, "Vet Two", "v2@sched.test", "MALE");
        registerApprovedSingles(session, tid, altCat, p5);
        registerApprovedSingles(session, tid, altCat, p6);
        String altMatchId = generateDraw(session, tid, altCat).get("matches").get(0).get("id").asText();

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch gate = new CountDownLatch(1);
        List<Callable<Integer>> tasks = List.of(
                () -> {
                    gate.await();
                    return mockMvc.perform(put("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/schedules/matches/" + wsMatchId)
                                    .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                                    .content("{\"courtId\":\"" + court1 + "\",\"scheduledStart\":\"2026-12-12T14:00:00Z\",\"scheduledEnd\":\"2026-12-12T14:45:00Z\"}"))
                            .andReturn().getResponse().getStatus();
                },
                () -> {
                    gate.await();
                    return mockMvc.perform(put("/api/v1/organizations/" + session.orgId() + "/tournaments/" + tid + "/schedules/matches/" + altMatchId)
                                    .cookie(session.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                                    .content("{\"courtId\":\"" + court1 + "\",\"scheduledStart\":\"2026-12-12T14:15:00Z\",\"scheduledEnd\":\"2026-12-12T15:00:00Z\"}"))
                            .andReturn().getResponse().getStatus();
                }
        );
        List<Future<Integer>> futures = new ArrayList<>();
        for (Callable<Integer> t : tasks) futures.add(pool.submit(t));
        gate.countDown();
        int okCount = 0, conflictCount = 0;
        for (Future<Integer> f : futures) {
            int st = f.get();
            if (st == 200) okCount++;
            else if (st == 409) conflictCount++;
        }
        pool.shutdown();
        assertThat(okCount).isEqualTo(1);
        assertThat(conflictCount).isEqualTo(1);
    }

    private record Session(MockCookie cookie, String orgId) {}

    private Session registerOrg(String email, String orgName) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/auth/register-organization").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizationName":"%s","administratorName":"Sched Admin","email":"%s",
                                  "password":"StrongPassword#99","country":"India","phone":"+91 9876543210","acceptTerms":true
                                }""".formatted(orgName, email)))
                .andExpect(status().isCreated()).andReturn();
        return new Session(new MockCookie("TOS_SESSION", r.getResponse().getCookie("TOS_SESSION").getValue()),
                objectMapper.readTree(r.getResponse().getContentAsString()).get("activeOrganization").get("id").asText());
    }

    private String createTournament(Session s) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Schedule Cup\",\"level\":\"DISTRICT\",\"venueName\":\"Arena\",\"startDate\":\"2026-12-10\",\"endDate\":\"2026-12-12\"}"))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private String createCourt(Session s, String vid, String name, int num) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/venues/" + vid + "/courts")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + name + "\",\"courtNumber\":" + num + ",\"hallName\":\"Main Arena\"}"))
                .andExpect(status().isOk()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private String createCategory(Session s, String tid, String name, String code, String format) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/categories")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + name + "\",\"discipline\":\"" + code + "\",\"matchFormat\":\"" + format + "\",\"gender\":\"OPEN\",\"ageGroup\":\"OPEN\",\"drawFormat\":\"KNOCKOUT\",\"maxEntries\":16,\"entryFeeMinor\":0}"))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private String createPlayer(Session s, String name, String email, String gender) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/players")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"" + name + "\",\"email\":\"" + email + "\",\"gender\":\"" + gender + "\"}"))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("id").asText();
    }

    private void registerApprovedSingles(Session s, String tid, String cid, String pid) throws Exception {
        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/registrations")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + cid + "\",\"playerId\":\"" + pid + "\"}"))
                .andExpect(status().isCreated());
    }

    private void registerApprovedDoubles(Session s, String tid, String cid, String p1, String p2) throws Exception {
        mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/registrations")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + cid + "\",\"playerId\":\"" + p1 + "\",\"partnerPlayerId\":\"" + p2 + "\",\"autoConfirmPartner\":true}"))
                .andExpect(status().isCreated());
    }

    private JsonNode generateDraw(Session s, String tid, String cid) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/v1/organizations/" + s.orgId() + "/tournaments/" + tid + "/categories/" + cid + "/draws/generate")
                        .cookie(s.cookie()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"format\":\"KNOCKOUT\"}"))
                .andExpect(status().isOk()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString());
    }
}
