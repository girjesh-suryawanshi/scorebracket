package com.tournamentos.seeding;

import com.tournamentos.audit.AuditService;
import com.tournamentos.registrations.RegistrationService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class SeedingService {

    private final SeedingRepository seedingRepo;
    private final RegistrationService registrationService;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;

    SeedingService(
            SeedingRepository seedingRepo,
            RegistrationService registrationService,
            AuditService auditService,
            JdbcTemplate jdbcTemplate
    ) {
        this.seedingRepo = seedingRepo;
        this.registrationService = registrationService;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
    }

    public record SeedingEntryDto(
            UUID registrationId,
            String displayParticipant,
            Integer seedNumber,
            int rankingPoints
    ) {}

    public record SeedAssignment(UUID registrationId, int seedNumber) {}

    @Transactional(readOnly = true)
    public List<SeedingEntryDto> listCategoryEntrantsWithSeeds(UUID orgId, UUID tournamentId, UUID categoryId) {
        var regs = registrationService.listForTournament(orgId, tournamentId, "APPROVED", categoryId).stream()
                .filter(r -> !("DOUBLES".equalsIgnoreCase(r.entryType()) && (r.teamId() == null || r.partnerWanted())))
                .toList();
        Map<UUID, Integer> seedMap = new HashMap<>();
        for (SeedingEntity s : seedingRepo.findByCategoryIdOrderBySeedNumberAsc(categoryId)) {
            seedMap.put(s.getRegistrationId(), s.getSeedNumber());
        }
        Map<UUID, Integer> pointsMap = loadRankingPointsByRegistration(categoryId);
        return regs.stream()
                .map(r -> new SeedingEntryDto(
                        r.id(),
                        r.displayParticipant(),
                        seedMap.get(r.id()),
                        pointsMap.getOrDefault(r.id(), 0)
                ))
                .sorted((a, b) -> {
                    if (a.seedNumber() != null && b.seedNumber() != null) return Integer.compare(a.seedNumber(), b.seedNumber());
                    if (a.seedNumber() != null) return -1;
                    if (b.seedNumber() != null) return 1;
                    return Integer.compare(b.rankingPoints(), a.rankingPoints());
                })
                .toList();
    }

    @Transactional
    public List<SeedingEntryDto> saveSeedings(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId, List<SeedAssignment> assignments) {
        Set<Integer> usedSeeds = new HashSet<>();
        Set<UUID> usedRegs = new HashSet<>();
        for (SeedAssignment a : assignments) {
            if (a.seedNumber() < 1) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Seed numbers must be >= 1.");
            }
            if (!usedSeeds.add(a.seedNumber()) || !usedRegs.add(a.registrationId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duplicate seed numbers or registration IDs.");
            }
        }
        seedingRepo.deleteByCategoryId(categoryId);
        seedingRepo.flush();
        Map<UUID, Integer> pointsMap = loadRankingPointsByRegistration(categoryId);
        Instant now = Instant.now();
        for (SeedAssignment a : assignments) {
            seedingRepo.save(new SeedingEntity(
                    UUID.randomUUID(), categoryId, a.registrationId(), a.seedNumber(),
                    pointsMap.getOrDefault(a.registrationId(), 0), now
            ));
        }
        auditService.record(orgId, actorUserId, "CATEGORY_SEEDINGS_UPDATED", "TOURNAMENT_CATEGORY", categoryId.toString(), null);
        return listCategoryEntrantsWithSeeds(orgId, tournamentId, categoryId);
    }

    @Transactional
    public List<SeedingEntryDto> autoSeedByRanking(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId, int maxSeeds) {
        var entrants = listCategoryEntrantsWithSeeds(orgId, tournamentId, categoryId);
        var sorted = entrants.stream()
                .sorted((a, b) -> Integer.compare(b.rankingPoints(), a.rankingPoints()))
                .limit(Math.max(1, maxSeeds))
                .toList();
        List<SeedAssignment> assignments = new java.util.ArrayList<>();
        for (int i = 0; i < sorted.size(); i++) {
            assignments.add(new SeedAssignment(sorted.get(i).registrationId(), i + 1));
        }
        return saveSeedings(orgId, tournamentId, categoryId, actorUserId, assignments);
    }

    private Map<UUID, Integer> loadRankingPointsByRegistration(UUID categoryId) {
        Map<UUID, Integer> result = new HashMap<>();
        jdbcTemplate.query(
                """
                SELECT rp.registration_id, COALESCE(MAX(pp.ranking_points), 0) AS pts
                FROM registration_participants rp
                LEFT JOIN player_profiles pp ON pp.player_id = rp.player_id
                WHERE rp.category_id = ? AND rp.active_flag = TRUE
                GROUP BY rp.registration_id
                """,
                rs -> {
                    result.put(UUID.fromString(rs.getString("registration_id")), rs.getInt("pts"));
                },
                categoryId
        );
        return result;
    }

    /**
     * Loads normalized club or custom-field affiliation per registration for draw separation.
     */
    @Transactional(readOnly = true)
    public Map<UUID, String> loadAffiliationsByRegistration(UUID categoryId, String separationFieldKey) {
        Map<UUID, String> result = new HashMap<>();
        if (separationFieldKey != null && !separationFieldKey.isBlank()) {
            jdbcTemplate.query(
                    """
                    SELECT r.id AS registration_id, rcv.value_text AS val
                    FROM registrations r
                    JOIN registration_custom_values rcv ON rcv.registration_id = r.id
                    WHERE r.category_id = ? AND LOWER(rcv.field_key) = LOWER(?)
                    """,
                    rs -> {
                        String val = rs.getString("val");
                        if (val != null && !val.isBlank()) {
                            result.put(UUID.fromString(rs.getString("registration_id")), val.trim().toLowerCase());
                        }
                    },
                    categoryId, separationFieldKey.trim()
            );
            return result;
        }
        jdbcTemplate.query(
                """
                SELECT rp.registration_id, MAX(p.club_name) AS club_name
                FROM registration_participants rp
                JOIN players p ON p.id = rp.player_id
                WHERE rp.category_id = ? AND rp.active_flag = TRUE
                GROUP BY rp.registration_id
                """,
                rs -> {
                    String club = rs.getString("club_name");
                    if (club != null && !club.isBlank()) {
                        result.put(UUID.fromString(rs.getString("registration_id")), club.trim().toLowerCase());
                    }
                },
                categoryId
        );
        return result;
    }
}
