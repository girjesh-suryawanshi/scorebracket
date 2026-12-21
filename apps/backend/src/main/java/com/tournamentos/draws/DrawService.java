package com.tournamentos.draws;

import com.tournamentos.audit.AuditService;
import com.tournamentos.seeding.SeedingService;
import com.tournamentos.shared.TokenHashUtil;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class DrawService {

    private final CompetitionStageRepository stageRepo;
    private final CompetitionGroupRepository groupRepo;
    private final GroupMembershipRepository groupMemberRepo;
    private final DrawRepository drawRepo;
    private final DrawVersionRepository versionRepo;
    private final MatchRepository matchRepo;
    private final MatchParticipantRepository participantRepo;
    private final MatchDependencyRepository dependencyRepo;
    private final SeedingService seedingService;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;

    DrawService(
            CompetitionStageRepository stageRepo,
            CompetitionGroupRepository groupRepo,
            GroupMembershipRepository groupMemberRepo,
            DrawRepository drawRepo,
            DrawVersionRepository versionRepo,
            MatchRepository matchRepo,
            MatchParticipantRepository participantRepo,
            MatchDependencyRepository dependencyRepo,
            SeedingService seedingService,
            AuditService auditService,
            JdbcTemplate jdbcTemplate
    ) {
        this.stageRepo = stageRepo;
        this.groupRepo = groupRepo;
        this.groupMemberRepo = groupMemberRepo;
        this.drawRepo = drawRepo;
        this.versionRepo = versionRepo;
        this.matchRepo = matchRepo;
        this.participantRepo = participantRepo;
        this.dependencyRepo = dependencyRepo;
        this.seedingService = seedingService;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
    }

    public record ParticipantSlotDto(int slotNumber, UUID registrationId, String displayName, Integer seedNumber, boolean bye) {}

    public record DrawMatchDto(
            UUID id,
            String matchCode,
            UUID groupId,
            int roundNumber,
            String roundName,
            int matchOrder,
            String status,
            boolean bye,
            UUID winnerRegistrationId,
            String scoreSummary,
            UUID nextMatchId,
            Integer nextTargetSlot,
            List<ParticipantSlotDto> participants
    ) {}

    public record GroupDto(UUID id, String groupCode, String name, int advancingTop, List<String> members) {}

    public record DrawViewDto(
            UUID id,
            UUID categoryId,
            String format,
            int bracketSize,
            String status,
            int versionNumber,
            String algorithmVersion,
            String inputsHash,
            long randomSeed,
            boolean validationPassed,
            Instant publishedAt,
            List<GroupDto> groups,
            List<DrawMatchDto> matches
    ) {}

    public record GenerateDrawRequest(String format, Long randomSeed, Integer groupCount) {}

    public record SwapSlotsRequest(UUID matchAId, int slotA, UUID matchBId, int slotB) {}

    @Transactional(readOnly = true)
    public DrawViewDto getDraw(UUID orgId, UUID tournamentId, UUID categoryId) {
        assertCategoryOwned(orgId, tournamentId, categoryId);
        return drawRepo.findByCategoryIdAndOrganizationId(categoryId, orgId)
                .map(this::toViewDto)
                .orElse(null);
    }

    @Transactional
    public DrawViewDto generateDraw(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId, GenerateDrawRequest req) {
        String catFormat = assertCategoryOwned(orgId, tournamentId, categoryId);
        String format = (req != null && req.format() != null && !req.format().isBlank())
                ? req.format().trim().toUpperCase(Locale.ROOT)
                : catFormat;
        if (!Set.of("KNOCKOUT", "ROUND_ROBIN", "GROUPS", "GROUP_TO_KNOCKOUT").contains(format)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported draw format: " + format);
        }

        // Block regeneration once any non-bye match has started or completed
        List<MatchEntity> existingMatches = matchRepo.findByDrawVersionIdOrderByRoundNumberAscMatchOrderAsc(
                drawRepo.findByCategoryIdAndOrganizationId(categoryId, orgId).map(DrawEntity::getCurrentVersionId).orElse(UUID.randomUUID())
        );
        boolean activeStarted = existingMatches.stream()
                .anyMatch(m -> !m.isBye() && Set.of("LIVE", "COMPLETED", "SUSPENDED").contains(m.getStatus()));
        if (activeStarted) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot regenerate draw after matches have started or completed.");
        }

        var entrants = seedingService.listCategoryEntrantsWithSeeds(orgId, tournamentId, categoryId);
        if (entrants.size() < 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "At least 2 approved entrants are required to generate a draw.");
        }

        long randomSeed = (req != null && req.randomSeed() != null) ? req.randomSeed() : System.nanoTime();
        String algorithmVersion = switch (format) {
            case "ROUND_ROBIN" -> "CIRCLE_RR_V1";
            case "GROUPS", "GROUP_TO_KNOCKOUT" -> "GROUP_TO_KO_V1";
            default -> "BWF_KNOCKOUT_V1";
        };
        String inputsHash = computeInputsHash(entrants, format, randomSeed, algorithmVersion);
        Instant now = Instant.now();

        // Clean prior draft matches/stages for category before persisting new draw version
        matchRepo.deleteByCategoryId(categoryId);
        groupRepo.deleteByCategoryId(categoryId);
        stageRepo.deleteByCategoryId(categoryId);
        matchRepo.flush();

        int bracketSize = "KNOCKOUT".equals(format)
                ? BracketPlacementEngine.nextPowerOfTwo(entrants.size())
                : entrants.size();

        DrawEntity draw = drawRepo.findByCategoryIdAndOrganizationId(categoryId, orgId).orElse(null);
        UUID versionId = UUID.randomUUID();
        int nextVersionNum;
        if (draw == null) {
            UUID drawId = UUID.randomUUID();
            nextVersionNum = 1;
            draw = new DrawEntity(drawId, orgId, tournamentId, categoryId, format, bracketSize, versionId, now);
            drawRepo.saveAndFlush(draw);
        } else {
            nextVersionNum = (int) versionRepo.countByDrawId(draw.getId()) + 1;
            draw.updateDraftVersion(format, bracketSize, versionId, now);
            drawRepo.saveAndFlush(draw);
        }

        DrawVersionEntity version = versionRepo.saveAndFlush(new DrawVersionEntity(
                versionId, draw.getId(), nextVersionNum, algorithmVersion, inputsHash, randomSeed, true, actorUserId, now
        ));

        switch (format) {
            case "ROUND_ROBIN" -> persistRoundRobin(orgId, tournamentId, categoryId, version.getId(), entrants, randomSeed, now);
            case "GROUPS", "GROUP_TO_KNOCKOUT" -> persistGroupToKnockout(orgId, tournamentId, categoryId, version.getId(), entrants, req != null ? req.groupCount() : null, randomSeed, now);
            default -> persistKnockout(orgId, tournamentId, categoryId, version.getId(), entrants, randomSeed, now);
        }

        auditService.record(orgId, actorUserId, "DRAW_GENERATED", "DRAW", draw.getId().toString(),
                "{\"version\":" + nextVersionNum + ",\"seed\":" + randomSeed + "}");
        return toViewDto(draw);
    }

    @Transactional
    public DrawViewDto swapSlots(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId, SwapSlotsRequest req) {
        assertCategoryOwned(orgId, tournamentId, categoryId);
        DrawEntity draw = drawRepo.findByCategoryIdAndOrganizationId(categoryId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Draw not found."));
        if ("PUBLISHED".equals(draw.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot swap draw slots after publication.");
        }
        MatchEntity mA = matchRepo.findByIdAndOrganizationId(req.matchAId(), orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match A not found."));
        MatchEntity mB = matchRepo.findByIdAndOrganizationId(req.matchBId(), orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match B not found."));
        if (!categoryId.equals(mA.getCategoryId()) || !categoryId.equals(mB.getCategoryId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Matches do not belong to target category.");
        }
        MatchParticipantEntity pA = participantRepo.findByMatchIdAndSlotNumber(mA.getId(), req.slotA())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Slot A not found."));
        MatchParticipantEntity pB = participantRepo.findByMatchIdAndSlotNumber(mB.getId(), req.slotB())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Slot B not found."));

        UUID regA = pA.getRegistrationId();
        String nameA = pA.getDisplayName();
        Integer seedA = pA.getSeedNumber();
        boolean byeA = pA.isBye();

        pA.assign(pB.getRegistrationId(), pB.getDisplayName(), pB.getSeedNumber(), pB.isBye());
        pB.assign(regA, nameA, seedA, byeA);
        participantRepo.saveAndFlush(pA);
        participantRepo.saveAndFlush(pB);

        auditService.record(orgId, actorUserId, "DRAW_SLOTS_SWAPPED", "DRAW", draw.getId().toString(), null);
        return toViewDto(draw);
    }

    @Transactional
    public DrawViewDto publishDraw(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId) {
        assertCategoryOwned(orgId, tournamentId, categoryId);
        DrawEntity draw = drawRepo.findByCategoryIdAndOrganizationId(categoryId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Draw not found."));
        draw.publish(Instant.now());
        drawRepo.saveAndFlush(draw);
        auditService.record(orgId, actorUserId, "DRAW_PUBLISHED", "DRAW", draw.getId().toString(), null);
        return toViewDto(draw);
    }

    /**
     * Marks a match COMPLETED and idempotently propagates winner into downstream match slot (exactly once).
     */
    @Transactional
    public DrawMatchDto advanceMatchWinner(UUID orgId, UUID matchId, int winnerSlot, String scoreSummary, UUID actorUserId) {
        MatchEntity match = matchRepo.findByIdAndOrganizationId(matchId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found."));
        MatchParticipantEntity winner = participantRepo.findByMatchIdAndSlotNumber(matchId, winnerSlot)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid winner slot: " + winnerSlot));
        if (winner.getRegistrationId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected slot has no participant.");
        }

        Instant now = Instant.now();
        match.complete(winnerSlot, winner.getRegistrationId(), scoreSummary, now);
        matchRepo.saveAndFlush(match);

        dependencyRepo.findBySourceMatchIdAndOutcomeType(matchId, "WINNER").ifPresent(dep -> {
            if (dep.getPropagatedAt() == null) {
                participantRepo.findByMatchIdAndSlotNumber(dep.getTargetMatchId(), dep.getTargetSlot()).ifPresent(slot -> {
                    slot.assign(winner.getRegistrationId(), winner.getDisplayName(), winner.getSeedNumber(), false);
                    participantRepo.saveAndFlush(slot);
                });
                var slots = participantRepo.findByMatchIdOrderBySlotNumberAsc(dep.getTargetMatchId());
                boolean bothReady = slots.size() == 2 && slots.stream().allMatch(s -> s.getRegistrationId() != null);
                if (bothReady) {
                    matchRepo.findById(dep.getTargetMatchId()).ifPresent(target -> {
                        target.markReadyIfBothAssigned(now);
                        matchRepo.saveAndFlush(target);
                    });
                }
                dep.markPropagated(now);
                dependencyRepo.saveAndFlush(dep);
            }
        });

        auditService.record(orgId, actorUserId, "MATCH_WINNER_ADVANCED", "MATCH", matchId.toString(), null);
        return toMatchDto(match);
    }

    private void persistKnockout(
            UUID orgId, UUID tournamentId, UUID categoryId, UUID versionId,
            List<SeedingService.SeedingEntryDto> entrants, long randomSeed, Instant now
    ) {
        CompetitionStageEntity koStage = stageRepo.saveAndFlush(new CompetitionStageEntity(
                UUID.randomUUID(), tournamentId, categoryId, "KNOCKOUT", "Main Draw Knockout", 1, now
        ));
        var r1Slots = BracketPlacementEngine.buildKnockoutSlots(entrants, randomSeed);
        int bracketSize = r1Slots.size();
        int totalRounds = Integer.numberOfTrailingZeros(bracketSize);

        List<List<MatchEntity>> rounds = new ArrayList<>();
        int seq = 1;
        for (int r = 1; r <= totalRounds; r++) {
            int matchesInRound = bracketSize >> r;
            String rName = BracketPlacementEngine.roundName(matchesInRound, "");
            List<MatchEntity> roundList = new ArrayList<>(matchesInRound);
            for (int m = 0; m < matchesInRound; m++) {
                boolean isR1Bye = (r == 1) && (r1Slots.get(m * 2).bye() || r1Slots.get(m * 2 + 1).bye());
                String status = isR1Bye ? "COMPLETED" : (r == 1 ? "READY" : "PENDING");
                MatchEntity me = matchRepo.saveAndFlush(new MatchEntity(
                        UUID.randomUUID(), orgId, tournamentId, categoryId, versionId, koStage.getId(), null,
                        "M-" + seq++, r, rName, m + 1, status, isR1Bye, now
                ));
                roundList.add(me);
            }
            rounds.add(roundList);
        }

        // Populate Round 1 + placeholder slots for Round 2..Final and wire dependencies
        for (int r = 0; r < totalRounds; r++) {
            List<MatchEntity> cur = rounds.get(r);
            for (int m = 0; m < cur.size(); m++) {
                MatchEntity match = cur.get(m);
                if (r == 0) {
                    var s1 = r1Slots.get(m * 2);
                    var s2 = r1Slots.get(m * 2 + 1);
                    participantRepo.saveAndFlush(new MatchParticipantEntity(
                            UUID.randomUUID(), match.getId(), 1,
                            s1.bye() ? null : s1.entrant().registrationId(),
                            s1.bye() ? "BYE" : s1.entrant().displayParticipant(),
                            s1.bye() ? null : s1.entrant().seedNumber(),
                            s1.bye()
                    ));
                    participantRepo.saveAndFlush(new MatchParticipantEntity(
                            UUID.randomUUID(), match.getId(), 2,
                            s2.bye() ? null : s2.entrant().registrationId(),
                            s2.bye() ? "BYE" : s2.entrant().displayParticipant(),
                            s2.bye() ? null : s2.entrant().seedNumber(),
                            s2.bye()
                    ));
                } else {
                    participantRepo.saveAndFlush(new MatchParticipantEntity(UUID.randomUUID(), match.getId(), 1, null, "TBD", null, false));
                    participantRepo.saveAndFlush(new MatchParticipantEntity(UUID.randomUUID(), match.getId(), 2, null, "TBD", null, false));
                }

                if (r + 1 < totalRounds) {
                    MatchEntity target = rounds.get(r + 1).get(m / 2);
                    int targetSlot = (m % 2 == 0) ? 1 : 2;
                    dependencyRepo.saveAndFlush(new MatchDependencyEntity(UUID.randomUUID(), match.getId(), target.getId(), targetSlot));
                }
            }
        }

        // Auto-propagate Round 1 BYEs exactly once
        for (MatchEntity r1Match : rounds.get(0)) {
            if (r1Match.isBye()) {
                var parts = participantRepo.findByMatchIdOrderBySlotNumberAsc(r1Match.getId());
                MatchParticipantEntity real = parts.stream().filter(p -> !p.isBye() && p.getRegistrationId() != null).findFirst().orElse(null);
                if (real != null) {
                    advanceMatchWinner(orgId, r1Match.getId(), real.getSlotNumber(), "BYE", null);
                }
            }
        }
    }

    private void persistRoundRobin(
            UUID orgId, UUID tournamentId, UUID categoryId, UUID versionId,
            List<SeedingService.SeedingEntryDto> entrants, long randomSeed, Instant now
    ) {
        CompetitionStageEntity stage = stageRepo.saveAndFlush(new CompetitionStageEntity(
                UUID.randomUUID(), tournamentId, categoryId, "ROUND_ROBIN", "Round Robin League", 1, now
        ));
        var rounds = BracketPlacementEngine.buildRoundRobinRounds(entrants, randomSeed);
        int seq = 1;
        for (int r = 0; r < rounds.size(); r++) {
            var pairs = rounds.get(r);
            for (int m = 0; m < pairs.size(); m++) {
                var pair = pairs.get(m);
                MatchEntity me = matchRepo.saveAndFlush(new MatchEntity(
                        UUID.randomUUID(), orgId, tournamentId, categoryId, versionId, stage.getId(), null,
                        "RR-" + seq++, r + 1, "Round " + (r + 1), m + 1, "READY", false, now
                ));
                participantRepo.saveAndFlush(new MatchParticipantEntity(
                        UUID.randomUUID(), me.getId(), 1, pair.first().registrationId(), pair.first().displayParticipant(), pair.first().seedNumber(), false
                ));
                participantRepo.saveAndFlush(new MatchParticipantEntity(
                        UUID.randomUUID(), me.getId(), 2, pair.second().registrationId(), pair.second().displayParticipant(), pair.second().seedNumber(), false
                ));
            }
        }
    }

    private void persistGroupToKnockout(
            UUID orgId, UUID tournamentId, UUID categoryId, UUID versionId,
            List<SeedingService.SeedingEntryDto> entrants, Integer requestedGroups, long randomSeed, Instant now
    ) {
        int groupCount = (requestedGroups != null && requestedGroups >= 2) ? Math.min(requestedGroups, entrants.size() / 2) : Math.max(2, Math.min(4, entrants.size() / 3));
        groupCount = Math.max(2, Math.min(groupCount, entrants.size() / 2));

        CompetitionStageEntity groupStage = stageRepo.saveAndFlush(new CompetitionStageEntity(
                UUID.randomUUID(), tournamentId, categoryId, "GROUP_STAGE", "Group Stage", 1, now
        ));
        var partitions = BracketPlacementEngine.partitionSnakeGroups(entrants, groupCount, randomSeed);
        int seq = 1;
        for (int g = 0; g < partitions.size(); g++) {
            String code = String.valueOf((char) ('A' + g));
            CompetitionGroupEntity grp = groupRepo.saveAndFlush(new CompetitionGroupEntity(
                    UUID.randomUUID(), groupStage.getId(), categoryId, code, "Group " + code, 2, now
            ));
            var members = partitions.get(g);
            for (int p = 0; p < members.size(); p++) {
                groupMemberRepo.save(new GroupMembershipEntity(UUID.randomUUID(), grp.getId(), members.get(p).registrationId(), p + 1));
            }
            var rrRounds = BracketPlacementEngine.buildRoundRobinRounds(members, randomSeed + g);
            for (int r = 0; r < rrRounds.size(); r++) {
                for (int m = 0; m < rrRounds.get(r).size(); m++) {
                    var pair = rrRounds.get(r).get(m);
                    MatchEntity me = matchRepo.saveAndFlush(new MatchEntity(
                            UUID.randomUUID(), orgId, tournamentId, categoryId, versionId, groupStage.getId(), grp.getId(),
                            "G" + code + "-" + seq++, r + 1, "Group " + code + " · R" + (r + 1), m + 1, "READY", false, now
                    ));
                    participantRepo.saveAndFlush(new MatchParticipantEntity(UUID.randomUUID(), me.getId(), 1, pair.first().registrationId(), pair.first().displayParticipant(), pair.first().seedNumber(), false));
                    participantRepo.saveAndFlush(new MatchParticipantEntity(UUID.randomUUID(), me.getId(), 2, pair.second().registrationId(), pair.second().displayParticipant(), pair.second().seedNumber(), false));
                }
            }
        }
    }

    private String computeInputsHash(List<SeedingService.SeedingEntryDto> entrants, String format, long randomSeed, String algVersion) {
        StringBuilder sb = new StringBuilder(format).append('|').append(algVersion).append('|').append(randomSeed);
        entrants.stream()
                .sorted((a, b) -> a.registrationId().compareTo(b.registrationId()))
                .forEach(e -> sb.append('|').append(e.registrationId()).append(':').append(e.seedNumber()));
        return TokenHashUtil.sha256Hex(sb.toString().getBytes(StandardCharsets.UTF_8));
    }

    private String assertCategoryOwned(UUID orgId, UUID tournamentId, UUID categoryId) {
        try {
            return jdbcTemplate.queryForObject(
                    """
                    SELECT c.draw_format FROM tournament_categories c
                    JOIN tournaments t ON t.id = c.tournament_id
                    WHERE c.id = ? AND c.tournament_id = ? AND t.organization_id = ?
                    """,
                    String.class,
                    categoryId,
                    tournamentId,
                    orgId
            );
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found in tournament.");
        }
    }

    private DrawViewDto toViewDto(DrawEntity draw) {
        DrawVersionEntity v = versionRepo.findById(draw.getCurrentVersionId()).orElseThrow();
        List<DrawMatchDto> matches = matchRepo.findByDrawVersionIdOrderByRoundNumberAscMatchOrderAsc(v.getId()).stream()
                .map(this::toMatchDto)
                .toList();

        List<GroupDto> groups = new ArrayList<>();
        for (CompetitionGroupEntity g : groupRepo.findByCategoryIdOrderByGroupCodeAsc(draw.getCategoryId())) {
            List<String> memberNames = new ArrayList<>();
            jdbcTemplate.query(
                    """
                    SELECT gm.registration_id, COALESCE(t.display_name, p.full_name) AS label
                    FROM group_memberships gm
                    JOIN registrations r ON r.id = gm.registration_id
                    LEFT JOIN teams t ON t.id = r.team_id
                    LEFT JOIN registration_participants rp ON rp.registration_id = r.id AND rp.active_flag = TRUE
                    LEFT JOIN players p ON p.id = rp.player_id
                    WHERE gm.group_id = ?
                    ORDER BY gm.position_order ASC
                    """,
                    rs -> {
                        String label = rs.getString("label");
                        if (!memberNames.contains(label)) memberNames.add(label);
                    },
                    g.getId()
            );
            groups.add(new GroupDto(g.getId(), g.getGroupCode(), g.getName(), g.getAdvancingTop(), memberNames));
        }

        return new DrawViewDto(
                draw.getId(), draw.getCategoryId(), draw.getFormat(), draw.getBracketSize(),
                draw.getStatus(), v.getVersionNumber(), v.getAlgorithmVersion(), v.getInputsHash(),
                v.getRandomSeed(), v.isValidationPassed(), draw.getPublishedAt(), groups, matches
        );
    }

    private DrawMatchDto toMatchDto(MatchEntity m) {
        var dep = dependencyRepo.findBySourceMatchIdAndOutcomeType(m.getId(), "WINNER").orElse(null);
        var parts = participantRepo.findByMatchIdOrderBySlotNumberAsc(m.getId()).stream()
                .map(p -> new ParticipantSlotDto(p.getSlotNumber(), p.getRegistrationId(), p.getDisplayName(), p.getSeedNumber(), p.isBye()))
                .toList();
        return new DrawMatchDto(
                m.getId(), m.getMatchCode(), m.getGroupId(), m.getRoundNumber(), m.getRoundName(),
                m.getMatchOrder(), m.getStatus(), m.isBye(), m.getWinnerRegistrationId(), m.getScoreSummary(),
                dep != null ? dep.getTargetMatchId() : null,
                dep != null ? dep.getTargetSlot() : null,
                parts
        );
    }
}
