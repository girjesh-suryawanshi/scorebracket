package com.tournamentos.draws;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tournamentos.audit.AuditService;
import com.tournamentos.seeding.SeedingService;
import com.tournamentos.shared.PublicFileAssetHelper;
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
    private final DrawRevisionRepository revisionRepo;
    private final MatchRepository matchRepo;
    private final MatchParticipantRepository participantRepo;
    private final MatchDependencyRepository dependencyRepo;
    private final SeedingService seedingService;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;
    private final PublicFileAssetHelper fileAssetHelper;
    private final ObjectMapper objectMapper;

    DrawService(
            CompetitionStageRepository stageRepo,
            CompetitionGroupRepository groupRepo,
            GroupMembershipRepository groupMemberRepo,
            DrawRepository drawRepo,
            DrawVersionRepository versionRepo,
            DrawRevisionRepository revisionRepo,
            MatchRepository matchRepo,
            MatchParticipantRepository participantRepo,
            MatchDependencyRepository dependencyRepo,
            SeedingService seedingService,
            AuditService auditService,
            JdbcTemplate jdbcTemplate,
            PublicFileAssetHelper fileAssetHelper,
            ObjectMapper objectMapper
    ) {
        this.stageRepo = stageRepo;
        this.groupRepo = groupRepo;
        this.groupMemberRepo = groupMemberRepo;
        this.drawRepo = drawRepo;
        this.versionRepo = versionRepo;
        this.revisionRepo = revisionRepo;
        this.matchRepo = matchRepo;
        this.participantRepo = participantRepo;
        this.dependencyRepo = dependencyRepo;
        this.seedingService = seedingService;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
        this.fileAssetHelper = fileAssetHelper;
        this.objectMapper = objectMapper;
    }

    public record ParticipantSlotDto(int slotNumber, UUID registrationId, String displayName, Integer seedNumber, boolean bye) {}

    public record DrawMatchDto(
            UUID id,
            String matchCode,
            UUID groupId,
            String bracketStage,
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

    public record GroupMemberDto(UUID registrationId, String displayName, int positionOrder) {}

    public record GroupDto(UUID id, String groupCode, String name, int advancingTop, List<String> members, List<GroupMemberDto> memberItems) {}

    public record DrawRevisionDto(
            UUID id,
            int revisionNumber,
            String action,
            boolean wasPublished,
            String reason,
            String summary,
            UUID actorUserId,
            Instant createdAt
    ) {}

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
            List<DrawMatchDto> matches,
            List<String> separationWarnings
    ) {
        public DrawViewDto(
                UUID id, UUID categoryId, String format, int bracketSize, String status, int versionNumber,
                String algorithmVersion, String inputsHash, long randomSeed, boolean validationPassed,
                Instant publishedAt, List<GroupDto> groups, List<DrawMatchDto> matches
        ) {
            this(id, categoryId, format, bracketSize, status, versionNumber, algorithmVersion, inputsHash,
                    randomSeed, validationPassed, publishedAt, groups, matches, List.of());
        }
    }

    public record GenerateDrawRequest(
            String format,
            Long randomSeed,
            Integer groupCount,
            String separationMode,
            String separationFieldKey,
            Map<String, String> separationGroupMap
    ) {
        public GenerateDrawRequest(String format, Long randomSeed, Integer groupCount) {
            this(format, randomSeed, groupCount, null, null, null);
        }

        public GenerateDrawRequest(String format, Long randomSeed, Integer groupCount, String separationMode, String separationFieldKey) {
            this(format, randomSeed, groupCount, separationMode, separationFieldKey, null);
        }
    }

    public record SeparationPreviewRequest(
            String format,
            Integer groupCount,
            String separationMode,
            String separationFieldKey,
            Map<String, String> separationGroupMap
    ) {}

    public record SeparationPreviewGroupDto(String groupCode, List<String> participants) {}

    public record SeparationPreviewDto(
            String separationMode,
            String attributeKey,
            Map<String, Integer> attributeValueCounts,
            List<SeparationPreviewGroupDto> previewGroups,
            List<String> warnings
    ) {}

    public record SwapSlotsRequest(
            UUID matchAId,
            int slotA,
            UUID matchBId,
            int slotB,
            Boolean confirmPublishedModification,
            String reason
    ) {
        public SwapSlotsRequest(UUID matchAId, int slotA, UUID matchBId, int slotB) {
            this(matchAId, slotA, matchBId, slotB, false, null);
        }
    }

    public record IncompleteEntryDto(UUID registrationId, String registrationCode, String participantName, String reason) {}

    public record DrawReadinessDto(
            UUID categoryId,
            String categoryName,
            String discipline,
            String matchFormat,
            String defaultDrawFormat,
            int totalRegistrations,
            int approvedEligible,
            int pendingRegistrations,
            int incompleteDoublesCount,
            List<IncompleteEntryDto> incompleteEntries,
            int recommendedBracketSize,
            int requiredByes,
            int seededCount,
            boolean hasExistingDraw,
            String existingDrawStatus,
            boolean safeToRegenerate,
            boolean readyToGenerate,
            List<String> guidanceMessages
    ) {}

    public record ManualDrawRequest(
            String format,
            Integer groupCount,
            List<UUID> orderedRegistrationIds,
            Boolean startBlank,
            Integer slotCount,
            String reason
    ) {}

    public record AssignByeRequest(
            UUID matchId,
            int slotNumber,
            Boolean confirmPublishedModification,
            String reason
    ) {}

    public record ParticipantSlotEditRequest(
            UUID matchId,
            int slotNumber,
            UUID registrationId,
            Boolean confirmPublishedModification,
            String reason
    ) {}

    public record ReassignGroupRequest(
            UUID registrationId,
            UUID targetGroupId,
            Boolean confirmPublishedModification,
            String reason
    ) {}

    public record UnlockDrawRequest(String reason) {}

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

        SeparationRuleResolved sepRule = resolveSeparationRule(tournamentId, req);
        Map<UUID, String> affiliations = Map.of();
        if (!"NONE".equals(sepRule.mode())) {
            affiliations = seedingService.loadAffiliationsByRegistration(categoryId, sepRule.fieldKey());
        }

        List<String> genWarnings = new ArrayList<>();
        switch (format) {
            case "ROUND_ROBIN" -> persistRoundRobin(orgId, tournamentId, categoryId, version.getId(), entrants, randomSeed, now);
            case "GROUPS", "GROUP_TO_KNOCKOUT" -> persistGroupToKnockout(orgId, tournamentId, categoryId, version.getId(), entrants, req != null ? req.groupCount() : null, randomSeed, affiliations, sepRule.mode(), sepRule.groupMap(), genWarnings, now);
            default -> persistKnockout(orgId, tournamentId, categoryId, version.getId(), entrants, randomSeed, affiliations, sepRule.mode(), now);
        }

        auditService.record(orgId, actorUserId, "DRAW_GENERATED", "DRAW", draw.getId().toString(),
                "{\"version\":" + nextVersionNum + ",\"seed\":" + randomSeed + "}");
        recordRevision(orgId, tournamentId, categoryId, draw, "AUTO_GENERATED", false, null,
                "Auto-generated " + format + " draw v" + nextVersionNum + " (" + entrants.size() + " entrants)", actorUserId);
        return toViewDto(draw);
    }

    @Transactional
    public DrawViewDto createManualDraw(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId, ManualDrawRequest req) {
        String catFormat = assertCategoryOwned(orgId, tournamentId, categoryId);
        String format = (req != null && req.format() != null && !req.format().isBlank())
                ? req.format().trim().toUpperCase(Locale.ROOT)
                : catFormat;
        if (!Set.of("KNOCKOUT", "ROUND_ROBIN", "GROUPS", "GROUP_TO_KNOCKOUT").contains(format)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported draw format: " + format);
        }

        List<MatchEntity> existingMatches = matchRepo.findByDrawVersionIdOrderByRoundNumberAscMatchOrderAsc(
                drawRepo.findByCategoryIdAndOrganizationId(categoryId, orgId).map(DrawEntity::getCurrentVersionId).orElse(UUID.randomUUID())
        );
        boolean activeStarted = existingMatches.stream()
                .anyMatch(m -> !m.isBye() && Set.of("LIVE", "COMPLETED", "SUSPENDED").contains(m.getStatus()));
        if (activeStarted) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot create or replace manual draw after matches have started or completed.");
        }

        var approved = seedingService.listCategoryEntrantsWithSeeds(orgId, tournamentId, categoryId);
        boolean startBlank = req != null && Boolean.TRUE.equals(req.startBlank());
        if (!startBlank && approved.size() < 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "At least 2 approved entrants are required (or use Start Blank Bracket).");
        }

        Map<UUID, SeedingService.SeedingEntryDto> byRegId = new HashMap<>();
        for (var e : approved) {
            byRegId.put(e.registrationId(), e);
        }

        List<SeedingService.SeedingEntryDto> orderedEntrants = new ArrayList<>();
        if (req != null && req.orderedRegistrationIds() != null && !req.orderedRegistrationIds().isEmpty()) {
            Set<UUID> seen = new HashSet<>();
            for (UUID regId : req.orderedRegistrationIds()) {
                var e = byRegId.get(regId);
                if (e != null && seen.add(regId)) {
                    orderedEntrants.add(e);
                }
            }
            for (var e : approved) {
                if (seen.add(e.registrationId())) {
                    orderedEntrants.add(e);
                }
            }
        } else if (!startBlank) {
            orderedEntrants.addAll(approved);
        }

        matchRepo.deleteByCategoryId(categoryId);
        groupRepo.deleteByCategoryId(categoryId);
        stageRepo.deleteByCategoryId(categoryId);
        matchRepo.flush();

        Instant now = Instant.now();
        int effectiveCount = startBlank
                ? Math.max(4, req.slotCount() != null ? req.slotCount() : Math.max(4, approved.size()))
                : orderedEntrants.size();
        int bracketSize = "KNOCKOUT".equals(format)
                ? BracketPlacementEngine.nextPowerOfTwo(effectiveCount)
                : Math.max(2, effectiveCount);

        DrawEntity draw = drawRepo.findByCategoryIdAndOrganizationId(categoryId, orgId).orElse(null);
        UUID versionId = UUID.randomUUID();
        int nextVersionNum;
        if (draw == null) {
            nextVersionNum = 1;
            draw = drawRepo.saveAndFlush(new DrawEntity(UUID.randomUUID(), orgId, tournamentId, categoryId, format, bracketSize, versionId, now));
        } else {
            nextVersionNum = (int) versionRepo.countByDrawId(draw.getId()) + 1;
            draw.updateDraftVersion(format, bracketSize, versionId, now);
            drawRepo.saveAndFlush(draw);
        }
        String inputsHash = computeInputsHash(orderedEntrants, format + ":MANUAL", 0L, "MANUAL_V1");
        DrawVersionEntity version = versionRepo.saveAndFlush(new DrawVersionEntity(
                versionId, draw.getId(), nextVersionNum, "MANUAL_V1", inputsHash, 0L, true, actorUserId, now
        ));

        if ("ROUND_ROBIN".equals(format)) {
            persistRoundRobin(orgId, tournamentId, categoryId, version.getId(), orderedEntrants, 1L, now);
        } else if ("GROUPS".equals(format) || "GROUP_TO_KNOCKOUT".equals(format)) {
            persistGroupToKnockout(orgId, tournamentId, categoryId, version.getId(), orderedEntrants,
                    req != null ? req.groupCount() : null, 1L, Map.of(), "NONE", Map.of(), new ArrayList<>(), now);
        } else {
            persistManualKnockout(orgId, tournamentId, categoryId, version.getId(), orderedEntrants, bracketSize, now);
        }

        auditService.record(orgId, actorUserId, "DRAW_MANUAL_CREATED", "DRAW", draw.getId().toString(), null);
        recordRevision(orgId, tournamentId, categoryId, draw, "MANUAL_CREATED", false,
                req != null ? req.reason() : null,
                "Manual " + format + " draw created (" + (startBlank ? "blank template" : orderedEntrants.size() + " entrants") + ")", actorUserId);
        return toViewDto(draw);
    }

    @Transactional
    public DrawViewDto unlockDraw(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId, UnlockDrawRequest req) {
        assertCategoryOwned(orgId, tournamentId, categoryId);
        DrawEntity draw = findOwnedDraw(orgId, categoryId);
        if (!"PUBLISHED".equals(draw.getStatus())) {
            return toViewDto(draw);
        }
        String reason = req != null && req.reason() != null ? req.reason().trim() : "";
        if (reason.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A revision reason is required to unlock a published draw.");
        }
        draw.unlock(Instant.now());
        drawRepo.saveAndFlush(draw);
        auditService.record(orgId, actorUserId, "DRAW_UNLOCKED", "DRAW", draw.getId().toString(), null);
        recordRevision(orgId, tournamentId, categoryId, draw, "UNLOCKED_FOR_EDIT", true, reason,
                "Published draw unlocked for controlled modification", actorUserId);
        return toViewDto(draw);
    }

    @Transactional
    public DrawViewDto swapSlots(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId, SwapSlotsRequest req) {
        assertCategoryOwned(orgId, tournamentId, categoryId);
        DrawEntity draw = findOwnedDraw(orgId, categoryId);
        boolean wasPublished = "PUBLISHED".equals(draw.getStatus());
        assertEditableDraw(draw, Boolean.TRUE.equals(req.confirmPublishedModification()), req.reason());

        MatchEntity mA = matchRepo.findByIdAndOrganizationId(req.matchAId(), orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match A not found."));
        MatchEntity mB = matchRepo.findByIdAndOrganizationId(req.matchBId(), orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match B not found."));
        if (!categoryId.equals(mA.getCategoryId()) || !categoryId.equals(mB.getCategoryId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Matches do not belong to target category.");
        }
        assertMatchSlotMutable(mA);
        assertMatchSlotMutable(mB);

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

        if ("KNOCKOUT".equals(draw.getFormat())) {
            reconcileRound1Byes(orgId, draw);
        }

        auditService.record(orgId, actorUserId, "DRAW_SLOTS_SWAPPED", "DRAW", draw.getId().toString(), null);
        recordRevision(orgId, tournamentId, categoryId, draw, "SLOT_SWAPPED", wasPublished, req.reason(),
                "Swapped " + nameA + " (" + mA.getMatchCode() + "#" + req.slotA() + ") with "
                        + pA.getDisplayName() + " (" + mB.getMatchCode() + "#" + req.slotB() + ")", actorUserId);
        return toViewDto(draw);
    }

    @Transactional
    public DrawViewDto assignBye(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId, AssignByeRequest req) {
        assertCategoryOwned(orgId, tournamentId, categoryId);
        DrawEntity draw = findOwnedDraw(orgId, categoryId);
        if (!"KNOCKOUT".equals(draw.getFormat())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Manual BYE assignment applies to Knockout brackets only.");
        }
        boolean wasPublished = "PUBLISHED".equals(draw.getStatus());
        assertEditableDraw(draw, Boolean.TRUE.equals(req.confirmPublishedModification()), req.reason());

        MatchEntity match = matchRepo.findByIdAndOrganizationId(req.matchId(), orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found."));
        if (!categoryId.equals(match.getCategoryId()) || match.getRoundNumber() != 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "BYEs can only be assigned in Round-1 slots.");
        }
        assertMatchSlotMutable(match);
        int otherSlot = req.slotNumber() == 1 ? 2 : 1;
        MatchParticipantEntity other = participantRepo.findByMatchIdAndSlotNumber(match.getId(), otherSlot).orElseThrow();
        if (other.isBye()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot assign BYE against another BYE slot.");
        }
        MatchParticipantEntity target = participantRepo.findByMatchIdAndSlotNumber(match.getId(), req.slotNumber())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Target slot not found."));
        String removedName = target.getDisplayName();
        target.assign(null, "BYE", null, true);
        participantRepo.saveAndFlush(target);
        reconcileRound1Byes(orgId, draw);

        auditService.record(orgId, actorUserId, "DRAW_BYE_ASSIGNED", "DRAW", draw.getId().toString(), null);
        recordRevision(orgId, tournamentId, categoryId, draw, "BYE_ASSIGNED", wasPublished, req.reason(),
                "Assigned BYE to " + match.getMatchCode() + " slot " + req.slotNumber() + " (replaced " + removedName + ")", actorUserId);
        return toViewDto(draw);
    }

    @Transactional
    public DrawViewDto addParticipantToSlot(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId, ParticipantSlotEditRequest req) {
        assertCategoryOwned(orgId, tournamentId, categoryId);
        DrawEntity draw = findOwnedDraw(orgId, categoryId);
        boolean wasPublished = "PUBLISHED".equals(draw.getStatus());
        assertEditableDraw(draw, Boolean.TRUE.equals(req.confirmPublishedModification()), req.reason());
        if (req.registrationId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "registrationId is required.");
        }

        MatchEntity match = matchRepo.findByIdAndOrganizationId(req.matchId(), orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found."));
        if (!categoryId.equals(match.getCategoryId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Match does not belong to target category.");
        }
        assertMatchSlotMutable(match);

        // Prevent duplicate active placement in the same draw version
        List<MatchEntity> versionMatches = matchRepo.findByDrawVersionIdOrderByRoundNumberAscMatchOrderAsc(draw.getCurrentVersionId());
        for (MatchEntity vm : versionMatches) {
            if ("KNOCKOUT".equals(draw.getFormat()) && vm.getRoundNumber() != 1) continue;
            for (MatchParticipantEntity p : participantRepo.findByMatchIdOrderBySlotNumberAsc(vm.getId())) {
                if (req.registrationId().equals(p.getRegistrationId())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Participant is already placed in the draw (" + vm.getMatchCode() + ").");
                }
            }
        }

        var entrant = seedingService.listCategoryEntrantsWithSeeds(orgId, tournamentId, categoryId).stream()
                .filter(e -> e.registrationId().equals(req.registrationId()))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Approved registration not found in this category."));

        MatchParticipantEntity slot = participantRepo.findByMatchIdAndSlotNumber(match.getId(), req.slotNumber())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Slot not found."));
        slot.assign(entrant.registrationId(), entrant.displayParticipant(), entrant.seedNumber(), false);
        participantRepo.saveAndFlush(slot);

        if ("KNOCKOUT".equals(draw.getFormat())) {
            reconcileRound1Byes(orgId, draw);
        }

        auditService.record(orgId, actorUserId, "DRAW_PARTICIPANT_ADDED", "DRAW", draw.getId().toString(), null);
        recordRevision(orgId, tournamentId, categoryId, draw, "PARTICIPANT_ADDED", wasPublished, req.reason(),
                "Placed " + entrant.displayParticipant() + " into " + match.getMatchCode() + " slot " + req.slotNumber(), actorUserId);
        return toViewDto(draw);
    }

    @Transactional
    public DrawViewDto removeParticipantFromSlot(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId, ParticipantSlotEditRequest req) {
        assertCategoryOwned(orgId, tournamentId, categoryId);
        DrawEntity draw = findOwnedDraw(orgId, categoryId);
        boolean wasPublished = "PUBLISHED".equals(draw.getStatus());
        assertEditableDraw(draw, Boolean.TRUE.equals(req.confirmPublishedModification()), req.reason());

        MatchEntity match = matchRepo.findByIdAndOrganizationId(req.matchId(), orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found."));
        if (!categoryId.equals(match.getCategoryId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Match does not belong to target category.");
        }
        assertMatchSlotMutable(match);

        MatchParticipantEntity slot = participantRepo.findByMatchIdAndSlotNumber(match.getId(), req.slotNumber())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Slot not found."));
        String oldName = slot.getDisplayName();
        slot.assign(null, "BYE", null, true);
        participantRepo.saveAndFlush(slot);

        if ("KNOCKOUT".equals(draw.getFormat())) {
            reconcileRound1Byes(orgId, draw);
        }

        auditService.record(orgId, actorUserId, "DRAW_PARTICIPANT_REMOVED", "DRAW", draw.getId().toString(), null);
        recordRevision(orgId, tournamentId, categoryId, draw, "PARTICIPANT_REMOVED", wasPublished, req.reason(),
                "Removed " + oldName + " from " + match.getMatchCode() + " slot " + req.slotNumber(), actorUserId);
        return toViewDto(draw);
    }

    @Transactional
    public DrawViewDto reassignGroupMember(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId, ReassignGroupRequest req) {
        assertCategoryOwned(orgId, tournamentId, categoryId);
        DrawEntity draw = findOwnedDraw(orgId, categoryId);
        boolean wasPublished = "PUBLISHED".equals(draw.getStatus());
        assertEditableDraw(draw, Boolean.TRUE.equals(req.confirmPublishedModification()), req.reason());

        List<CompetitionGroupEntity> groups = groupRepo.findByCategoryIdOrderByGroupCodeAsc(categoryId);
        if (groups.size() < 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "At least 2 groups are required to move participants.");
        }
        CompetitionGroupEntity targetGroup = groups.stream()
                .filter(g -> g.getId().equals(req.targetGroupId()))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Target group not found."));

        // Block moving if any match in any group has started or completed
        List<MatchEntity> versionMatches = matchRepo.findByDrawVersionIdOrderByRoundNumberAscMatchOrderAsc(draw.getCurrentVersionId());
        boolean anyGroupStarted = versionMatches.stream()
                .anyMatch(m -> m.getGroupId() != null && Set.of("LIVE", "COMPLETED", "SUSPENDED").contains(m.getStatus()));
        if (anyGroupStarted) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot move players between groups after group matches have started.");
        }

        Map<UUID, SeedingService.SeedingEntryDto> entrantMap = new HashMap<>();
        seedingService.listCategoryEntrantsWithSeeds(orgId, tournamentId, categoryId)
                .forEach(e -> entrantMap.put(e.registrationId(), e));

        CompetitionGroupEntity sourceGroup = null;
        Map<UUID, List<UUID>> groupMemberRegs = new HashMap<>();
        for (CompetitionGroupEntity g : groups) {
            List<UUID> ids = new ArrayList<>();
            for (GroupMembershipEntity gm : groupMemberRepo.findByGroupIdOrderByPositionOrderAsc(g.getId())) {
                if (gm.getRegistrationId().equals(req.registrationId())) {
                    sourceGroup = g;
                } else {
                    ids.add(gm.getRegistrationId());
                }
            }
            groupMemberRegs.put(g.getId(), ids);
        }
        if (sourceGroup == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Participant not found in existing groups.");
        }
        if (sourceGroup.getId().equals(targetGroup.getId())) {
            return toViewDto(draw);
        }
        groupMemberRegs.get(targetGroup.getId()).add(req.registrationId());

        // Rebuild group memberships & group round-robin fixtures cleanly
        Instant now = Instant.now();
        UUID stageId = versionMatches.stream()
                .filter(m -> m.getGroupId() != null)
                .map(m -> m.getId())
                .findFirst()
                .map(mid -> {
                    UUID sid = jdbcTemplate.queryForObject("SELECT stage_id FROM matches WHERE id = ?", UUID.class, mid);
                    return sid;
                })
                .orElse(null);
        for (MatchEntity gm : versionMatches) {
            if (gm.getGroupId() != null) {
                matchRepo.delete(gm);
            }
        }
        for (CompetitionGroupEntity g : groups) {
            groupMemberRepo.deleteByGroupId(g.getId());
        }
        matchRepo.flush();
        groupMemberRepo.flush();

        int seq = 1;
        for (CompetitionGroupEntity g : groups) {
            List<SeedingService.SeedingEntryDto> members = new ArrayList<>();
            List<UUID> regIds = groupMemberRegs.get(g.getId());
            for (int p = 0; p < regIds.size(); p++) {
                UUID rid = regIds.get(p);
                groupMemberRepo.save(new GroupMembershipEntity(UUID.randomUUID(), g.getId(), rid, p + 1));
                var e = entrantMap.get(rid);
                if (e != null) members.add(e);
            }
            if (members.size() >= 2) {
                var rrRounds = BracketPlacementEngine.buildRoundRobinRounds(members, 1L);
                for (int r = 0; r < rrRounds.size(); r++) {
                    for (int m = 0; m < rrRounds.get(r).size(); m++) {
                        var pair = rrRounds.get(r).get(m);
                        MatchEntity me = matchRepo.saveAndFlush(new MatchEntity(
                                UUID.randomUUID(), orgId, tournamentId, categoryId, draw.getCurrentVersionId(), stageId, g.getId(),
                                "G" + g.getGroupCode() + "-" + seq++, r + 1, "Group " + g.getGroupCode() + " · R" + (r + 1), m + 1, "READY", false, now
                        ));
                        participantRepo.saveAndFlush(new MatchParticipantEntity(UUID.randomUUID(), me.getId(), 1, pair.first().registrationId(), pair.first().displayParticipant(), pair.first().seedNumber(), false));
                        participantRepo.saveAndFlush(new MatchParticipantEntity(UUID.randomUUID(), me.getId(), 2, pair.second().registrationId(), pair.second().displayParticipant(), pair.second().seedNumber(), false));
                    }
                }
            }
        }

        String playerName = entrantMap.containsKey(req.registrationId()) ? entrantMap.get(req.registrationId()).displayParticipant() : req.registrationId().toString();
        auditService.record(orgId, actorUserId, "DRAW_GROUP_REASSIGNED", "DRAW", draw.getId().toString(), null);
        recordRevision(orgId, tournamentId, categoryId, draw, "GROUP_REASSIGNED", wasPublished, req.reason(),
                "Moved " + playerName + " from " + sourceGroup.getName() + " to " + targetGroup.getName(), actorUserId);
        return toViewDto(draw);
    }

    @Transactional(readOnly = true)
    public List<DrawRevisionDto> listRevisions(UUID orgId, UUID tournamentId, UUID categoryId) {
        assertCategoryOwned(orgId, tournamentId, categoryId);
        return drawRepo.findByCategoryIdAndOrganizationId(categoryId, orgId)
                .map(draw -> revisionRepo.findByDrawIdOrderByRevisionNumberDesc(draw.getId()).stream()
                        .map(r -> new DrawRevisionDto(
                                r.getId(), r.getRevisionNumber(), r.getAction(), r.isWasPublished(),
                                r.getReason(), r.getSummary(), r.getActorUserId(), r.getCreatedAt()
                        ))
                        .toList())
                .orElse(List.of());
    }

    @Transactional
    public DrawViewDto publishDraw(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId) {
        assertCategoryOwned(orgId, tournamentId, categoryId);
        DrawEntity draw = findOwnedDraw(orgId, categoryId);
        draw.publish(Instant.now());
        drawRepo.saveAndFlush(draw);
        auditService.record(orgId, actorUserId, "DRAW_PUBLISHED", "DRAW", draw.getId().toString(), null);
        recordRevision(orgId, tournamentId, categoryId, draw, "PUBLISHED", false, null,
                "Published draw v" + versionRepo.findById(draw.getCurrentVersionId()).map(DrawVersionEntity::getVersionNumber).orElse(1), actorUserId);
        return toViewDto(draw);
    }

    /**
     * Builds an isolated PLATE (Consolation) knockout bracket from Round-1 losers of the MAIN knockout draw.
     */
    @Transactional
    public DrawViewDto generatePlateBracket(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId) {
        assertCategoryOwned(orgId, tournamentId, categoryId);
        DrawEntity draw = drawRepo.findByCategoryIdAndOrganizationId(categoryId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Generate the main draw first."));

        List<MatchEntity> existingPlate = matchRepo.findByDrawVersionIdOrderByRoundNumberAscMatchOrderAsc(draw.getCurrentVersionId())
                .stream().filter(m -> "PLATE".equals(m.getBracketStage())).toList();
        boolean plateStarted = existingPlate.stream()
                .anyMatch(m -> !m.isBye() && java.util.Set.of("LIVE", "COMPLETED", "SUSPENDED").contains(m.getStatus()));
        if (plateStarted) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot regenerate Plate bracket after matches started.");
        }

        List<MatchEntity> r1Main = matchRepo.findByDrawVersionIdOrderByRoundNumberAscMatchOrderAsc(draw.getCurrentVersionId())
                .stream()
                .filter(m -> "MAIN".equals(m.getBracketStage()) && m.getRoundNumber() == 1 && !m.isBye() && m.getWinnerRegistrationId() != null)
                .toList();

        List<SeedingService.SeedingEntryDto> losers = new ArrayList<>();
        for (MatchEntity m : r1Main) {
            UUID winId = m.getWinnerRegistrationId();
            for (MatchParticipantEntity p : participantRepo.findByMatchIdOrderBySlotNumberAsc(m.getId())) {
                if (p.getRegistrationId() != null && !p.getRegistrationId().equals(winId)) {
                    losers.add(new SeedingService.SeedingEntryDto(p.getRegistrationId(), p.getDisplayName(), null, 0));
                }
            }
        }
        if (losers.size() < 2) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "At least 2 completed Round-1 losers are required to build a Plate bracket.");
        }

        for (MatchEntity oldPlate : existingPlate) {
            matchRepo.delete(oldPlate);
        }
        matchRepo.flush();

        Instant now = Instant.now();
        CompetitionStageEntity plateStage = stageRepo.saveAndFlush(new CompetitionStageEntity(
                UUID.randomUUID(), tournamentId, categoryId, "PLATE", "Plate / Consolation Bracket", 2, now
        ));
        var r1Slots = BracketPlacementEngine.buildKnockoutSlots(losers, System.nanoTime());
        int bracketSize = r1Slots.size();
        int totalRounds = Integer.numberOfTrailingZeros(bracketSize);

        List<List<MatchEntity>> rounds = new ArrayList<>();
        int seq = 1;
        for (int r = 1; r <= totalRounds; r++) {
            int matchesInRound = bracketSize >> r;
            String rName = BracketPlacementEngine.roundName(matchesInRound, "Plate ");
            List<MatchEntity> roundList = new ArrayList<>(matchesInRound);
            for (int m = 0; m < matchesInRound; m++) {
                boolean isR1Bye = (r == 1) && (r1Slots.get(m * 2).bye() || r1Slots.get(m * 2 + 1).bye());
                String status = isR1Bye ? "COMPLETED" : (r == 1 ? "READY" : "PENDING");
                MatchEntity me = new MatchEntity(
                        UUID.randomUUID(), orgId, tournamentId, categoryId, draw.getCurrentVersionId(), plateStage.getId(), null,
                        "PLT-" + seq++, r, rName, m + 1, status, isR1Bye, now
                );
                me.setBracketStage("PLATE");
                roundList.add(matchRepo.saveAndFlush(me));
            }
            rounds.add(roundList);
        }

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
                            null, s1.bye()
                    ));
                    participantRepo.saveAndFlush(new MatchParticipantEntity(
                            UUID.randomUUID(), match.getId(), 2,
                            s2.bye() ? null : s2.entrant().registrationId(),
                            s2.bye() ? "BYE" : s2.entrant().displayParticipant(),
                            null, s2.bye()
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

        for (MatchEntity r1Match : rounds.get(0)) {
            if (r1Match.isBye()) {
                var parts = participantRepo.findByMatchIdOrderBySlotNumberAsc(r1Match.getId());
                MatchParticipantEntity real = parts.stream().filter(p -> !p.isBye() && p.getRegistrationId() != null).findFirst().orElse(null);
                if (real != null) {
                    advanceMatchWinner(orgId, r1Match.getId(), real.getSlotNumber(), "BYE", null);
                }
            }
        }

        auditService.record(orgId, actorUserId, "PLATE_BRACKET_GENERATED", "DRAW", draw.getId().toString(), null);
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
            List<SeedingService.SeedingEntryDto> entrants, long randomSeed,
            Map<UUID, String> affiliations, String separationMode, Instant now
    ) {
        CompetitionStageEntity koStage = stageRepo.saveAndFlush(new CompetitionStageEntity(
                UUID.randomUUID(), tournamentId, categoryId, "KNOCKOUT", "Main Draw Knockout", 1, now
        ));
        var r1Slots = BracketPlacementEngine.buildKnockoutSlots(entrants, randomSeed, affiliations, separationMode);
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

    @Transactional(readOnly = true)
    public SeparationPreviewDto previewSeparation(UUID orgId, UUID tournamentId, UUID categoryId, SeparationPreviewRequest req) {
        String catFormat = assertCategoryOwned(orgId, tournamentId, categoryId);
        var entrants = seedingService.listCategoryEntrantsWithSeeds(orgId, tournamentId, categoryId);
        SeparationRuleResolved sepRule = resolveSeparationRule(tournamentId,
                new GenerateDrawRequest(
                        req != null ? req.format() : catFormat,
                        42L,
                        req != null ? req.groupCount() : null,
                        req != null ? req.separationMode() : null,
                        req != null ? req.separationFieldKey() : null,
                        req != null ? req.separationGroupMap() : null
                ));
        Map<UUID, String> affiliations = "NONE".equals(sepRule.mode())
                ? Map.of()
                : seedingService.loadAffiliationsByRegistration(categoryId, sepRule.fieldKey());

        Map<String, Integer> valueCounts = new java.util.TreeMap<>();
        for (var e : entrants) {
            String val = affiliations.getOrDefault(e.registrationId(), "(Unspecified)");
            valueCounts.merge(val, 1, Integer::sum);
        }

        String format = (req != null && req.format() != null && !req.format().isBlank())
                ? req.format().trim().toUpperCase(Locale.ROOT)
                : catFormat;
        int requestedGroups = (req != null && req.groupCount() != null && req.groupCount() >= 2) ? req.groupCount() : 2;
        int groupCount = Math.max(2, Math.min(requestedGroups, Math.max(2, entrants.size() / 2)));

        List<String> warnings = new ArrayList<>();
        List<SeparationPreviewGroupDto> previewGroups = new ArrayList<>();
        if (entrants.size() >= 2 && ("GROUPS".equals(format) || "GROUP_TO_KNOCKOUT".equals(format))) {
            var partitions = BracketPlacementEngine.partitionSnakeGroups(
                    entrants, groupCount, 42L, affiliations, sepRule.mode(), sepRule.groupMap(), warnings);
            for (int g = 0; g < partitions.size(); g++) {
                String code = String.valueOf((char) ('A' + g));
                previewGroups.add(new SeparationPreviewGroupDto("Group " + code, partitions.get(g).stream()
                        .map(e -> e.displayParticipant() + (affiliations.containsKey(e.registrationId())
                                ? " [" + affiliations.get(e.registrationId()) + "]" : ""))
                        .toList()));
            }
        } else if (entrants.size() >= 2) {
            var slots = BracketPlacementEngine.buildKnockoutSlots(entrants, 42L, affiliations, sepRule.mode());
            warnings.addAll(BracketPlacementEngine.analyzeKnockoutSeparationWarnings(slots, affiliations));
            for (int i = 0; i + 1 < slots.size(); i += 2) {
                var a = slots.get(i);
                var b = slots.get(i + 1);
                String n1 = a.bye() ? "BYE" : a.entrant().displayParticipant()
                        + (affiliations.containsKey(a.entrant().registrationId()) ? " [" + affiliations.get(a.entrant().registrationId()) + "]" : "");
                String n2 = b.bye() ? "BYE" : b.entrant().displayParticipant()
                        + (affiliations.containsKey(b.entrant().registrationId()) ? " [" + affiliations.get(b.entrant().registrationId()) + "]" : "");
                previewGroups.add(new SeparationPreviewGroupDto("Round 1 Match " + ((i / 2) + 1), List.of(n1, n2)));
            }
        }
        return new SeparationPreviewDto(sepRule.mode(), sepRule.fieldKey(), valueCounts, previewGroups, warnings);
    }

    private void persistGroupToKnockout(
            UUID orgId, UUID tournamentId, UUID categoryId, UUID versionId,
            List<SeedingService.SeedingEntryDto> entrants, Integer requestedGroups, long randomSeed,
            Map<UUID, String> affiliations, String separationMode, Map<String, String> groupMap,
            List<String> warningsOut, Instant now
    ) {
        int groupCount = (requestedGroups != null && requestedGroups >= 2) ? Math.min(requestedGroups, entrants.size() / 2) : Math.max(2, Math.min(4, entrants.size() / 3));
        groupCount = Math.max(2, Math.min(groupCount, entrants.size() / 2));

        CompetitionStageEntity groupStage = stageRepo.saveAndFlush(new CompetitionStageEntity(
                UUID.randomUUID(), tournamentId, categoryId, "GROUP_STAGE", "Group Stage", 1, now
        ));
        var partitions = BracketPlacementEngine.partitionSnakeGroups(entrants, groupCount, randomSeed, affiliations, separationMode, groupMap, warningsOut);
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

    private void persistManualKnockout(
            UUID orgId, UUID tournamentId, UUID categoryId, UUID versionId,
            List<SeedingService.SeedingEntryDto> entrants, int bracketSize, Instant now
    ) {
        CompetitionStageEntity koStage = stageRepo.saveAndFlush(new CompetitionStageEntity(
                UUID.randomUUID(), tournamentId, categoryId, "KNOCKOUT", "Manual Main Draw Knockout", 1, now
        ));
        int totalRounds = Integer.numberOfTrailingZeros(bracketSize);
        List<List<MatchEntity>> rounds = new ArrayList<>();
        int seq = 1;
        for (int r = 1; r <= totalRounds; r++) {
            int matchesInRound = bracketSize >> r;
            String rName = BracketPlacementEngine.roundName(matchesInRound, "");
            List<MatchEntity> roundList = new ArrayList<>(matchesInRound);
            for (int m = 0; m < matchesInRound; m++) {
                boolean isR1Bye = false;
                if (r == 1) {
                    boolean has1 = (m * 2) < entrants.size();
                    boolean has2 = (m * 2 + 1) < entrants.size();
                    isR1Bye = has1 ^ has2 || (!has1 && !has2);
                }
                String status = (r == 1 && isR1Bye) ? "COMPLETED" : (r == 1 ? "READY" : "PENDING");
                roundList.add(matchRepo.saveAndFlush(new MatchEntity(
                        UUID.randomUUID(), orgId, tournamentId, categoryId, versionId, koStage.getId(), null,
                        "M-" + seq++, r, rName, m + 1, status, isR1Bye, now
                )));
            }
            rounds.add(roundList);
        }

        for (int r = 0; r < totalRounds; r++) {
            List<MatchEntity> cur = rounds.get(r);
            for (int m = 0; m < cur.size(); m++) {
                MatchEntity match = cur.get(m);
                if (r == 0) {
                    var e1 = (m * 2) < entrants.size() ? entrants.get(m * 2) : null;
                    var e2 = (m * 2 + 1) < entrants.size() ? entrants.get(m * 2 + 1) : null;
                    participantRepo.saveAndFlush(new MatchParticipantEntity(
                            UUID.randomUUID(), match.getId(), 1,
                            e1 != null ? e1.registrationId() : null,
                            e1 != null ? e1.displayParticipant() : "BYE",
                            e1 != null ? e1.seedNumber() : null,
                            e1 == null
                    ));
                    participantRepo.saveAndFlush(new MatchParticipantEntity(
                            UUID.randomUUID(), match.getId(), 2,
                            e2 != null ? e2.registrationId() : null,
                            e2 != null ? e2.displayParticipant() : "BYE",
                            e2 != null ? e2.seedNumber() : null,
                            e2 == null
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
        reconcileRound1Byes(orgId, drawRepo.findByCategoryIdAndOrganizationId(categoryId, orgId).orElseThrow());
    }

    private void reconcileRound1Byes(UUID orgId, DrawEntity draw) {
        Instant now = Instant.now();
        List<MatchEntity> r1 = matchRepo.findByDrawVersionIdOrderByRoundNumberAscMatchOrderAsc(draw.getCurrentVersionId())
                .stream()
                .filter(m -> "MAIN".equals(m.getBracketStage()) && m.getRoundNumber() == 1)
                .toList();
        for (MatchEntity m : r1) {
            if (!m.isBye() && Set.of("LIVE", "COMPLETED", "SUSPENDED").contains(m.getStatus())) {
                continue;
            }
            var parts = participantRepo.findByMatchIdOrderBySlotNumberAsc(m.getId());
            if (parts.size() < 2) continue;
            MatchParticipantEntity p1 = parts.get(0);
            MatchParticipantEntity p2 = parts.get(1);
            boolean b1 = p1.isBye() || p1.getRegistrationId() == null;
            boolean b2 = p2.isBye() || p2.getRegistrationId() == null;

            var dep = dependencyRepo.findBySourceMatchIdAndOutcomeType(m.getId(), "WINNER").orElse(null);
            if (b1 && b2) {
                m.resetForDraftEdit(true, "COMPLETED", now);
                matchRepo.saveAndFlush(m);
                if (dep != null) {
                    dep.clearPropagated();
                    dependencyRepo.saveAndFlush(dep);
                    participantRepo.findByMatchIdAndSlotNumber(dep.getTargetMatchId(), dep.getTargetSlot())
                            .ifPresent(ts -> { ts.assign(null, "BYE", null, true); participantRepo.saveAndFlush(ts); });
                }
            } else if (b1 || b2) {
                MatchParticipantEntity real = b1 ? p2 : p1;
                m.resetForDraftEdit(true, "READY", now);
                matchRepo.saveAndFlush(m);
                if (dep != null) {
                    dep.clearPropagated();
                    dependencyRepo.saveAndFlush(dep);
                }
                advanceMatchWinner(orgId, m.getId(), real.getSlotNumber(), "BYE", null);
            } else {
                m.resetForDraftEdit(false, "READY", now);
                matchRepo.saveAndFlush(m);
                if (dep != null && dep.getPropagatedAt() != null) {
                    MatchEntity targetMatch = matchRepo.findById(dep.getTargetMatchId()).orElse(null);
                    if (targetMatch != null && !Set.of("LIVE", "COMPLETED").contains(targetMatch.getStatus())) {
                        dep.clearPropagated();
                        dependencyRepo.saveAndFlush(dep);
                        participantRepo.findByMatchIdAndSlotNumber(dep.getTargetMatchId(), dep.getTargetSlot())
                                .ifPresent(ts -> { ts.assign(null, "TBD", null, false); participantRepo.saveAndFlush(ts); });
                    }
                }
            }
        }
    }

    private DrawEntity findOwnedDraw(UUID orgId, UUID categoryId) {
        return drawRepo.findByCategoryIdAndOrganizationId(categoryId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Draw not found."));
    }

    private void assertEditableDraw(DrawEntity draw, boolean confirmPublished, String reason) {
        if ("PUBLISHED".equals(draw.getStatus())) {
            if (!confirmPublished) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot modify a published draw without confirmation.");
            }
            if (reason == null || reason.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A modification reason is required to update a published draw.");
            }
        }
    }

    private void assertMatchSlotMutable(MatchEntity m) {
        if (!m.isBye() && Set.of("LIVE", "COMPLETED", "SUSPENDED").contains(m.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Match " + m.getMatchCode() + " already started or completed and is protected.");
        }
    }

    private void recordRevision(
            UUID orgId, UUID tournamentId, UUID categoryId, DrawEntity draw,
            String action, boolean wasPublished, String reason, String summary, UUID actorUserId
    ) {
        int nextRev = (int) revisionRepo.countByDrawId(draw.getId()) + 1;
        revisionRepo.saveAndFlush(new DrawRevisionEntity(
                UUID.randomUUID(), orgId, tournamentId, categoryId, draw.getId(), nextRev,
                action, wasPublished, reason != null && !reason.isBlank() ? reason.trim() : null,
                summary, null, actorUserId, Instant.now()
        ));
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
            List<GroupMemberDto> memberItems = new ArrayList<>();
            jdbcTemplate.query(
                    """
                    SELECT gm.registration_id, gm.position_order, COALESCE(t.display_name, p.full_name) AS label
                    FROM group_memberships gm
                    JOIN registrations r ON r.id = gm.registration_id
                    LEFT JOIN teams t ON t.id = r.team_id
                    LEFT JOIN registration_participants rp ON rp.registration_id = r.id AND rp.active_flag = TRUE
                    LEFT JOIN players p ON p.id = rp.player_id
                    WHERE gm.group_id = ?
                    ORDER BY gm.position_order ASC
                    """,
                    rs -> {
                        UUID regId = rs.getObject("registration_id", UUID.class);
                        String label = rs.getString("label");
                        int pos = rs.getInt("position_order");
                        if (!memberNames.contains(label)) {
                            memberNames.add(label);
                            memberItems.add(new GroupMemberDto(regId, label, pos));
                        }
                    },
                    g.getId()
            );
            groups.add(new GroupDto(g.getId(), g.getGroupCode(), g.getName(), g.getAdvancingTop(), memberNames, memberItems));
        }

        List<String> sepWarnings = computeRuntimeSeparationWarnings(draw, groups, matches);

        return new DrawViewDto(
                draw.getId(), draw.getCategoryId(), draw.getFormat(), draw.getBracketSize(),
                draw.getStatus(), v.getVersionNumber(), v.getAlgorithmVersion(), v.getInputsHash(),
                v.getRandomSeed(), v.isValidationPassed(), draw.getPublishedAt(), groups, matches, sepWarnings
        );
    }

    private record SeparationRuleResolved(String mode, String fieldKey, Map<String, String> groupMap) {}

    private SeparationRuleResolved resolveSeparationRule(UUID tournamentId, GenerateDrawRequest req) {
        String mode = (req != null && req.separationMode() != null && !req.separationMode().isBlank())
                ? req.separationMode().trim().toUpperCase(Locale.ROOT)
                : null;
        String fieldKey = (req != null && req.separationFieldKey() != null && !req.separationFieldKey().isBlank())
                ? req.separationFieldKey().trim()
                : null;
        Map<String, String> map = (req != null && req.separationGroupMap() != null) ? req.separationGroupMap() : new HashMap<>();

        List<Map<String, Object>> tRows = jdbcTemplate.queryForList(
                "SELECT default_separation_mode, separation_config_json FROM tournaments WHERE id = ?",
                tournamentId
        );
        if (!tRows.isEmpty()) {
            var r = tRows.get(0);
            if (mode == null && r.get("default_separation_mode") != null) {
                mode = String.valueOf(r.get("default_separation_mode")).trim().toUpperCase(Locale.ROOT);
            }
            Object cfgObj = r.get("separation_config_json");
            if (cfgObj != null && !String.valueOf(cfgObj).isBlank()) {
                try {
                    JsonNode root = objectMapper.readTree(String.valueOf(cfgObj));
                    if (fieldKey == null && root.hasNonNull("attributeKey")) {
                        fieldKey = root.get("attributeKey").asText();
                    }
                    if (map.isEmpty() && root.has("groupMappings") && root.get("groupMappings").isObject()) {
                        Map<String, String> parsed = new HashMap<>();
                        root.get("groupMappings").fields().forEachRemaining(e -> parsed.put(e.getKey(), e.getValue().asText()));
                        map = parsed;
                    }
                } catch (Exception ignored) {
                }
            }
        }
        return new SeparationRuleResolved(mode != null ? mode : "NONE", fieldKey, map);
    }

    private List<String> computeRuntimeSeparationWarnings(DrawEntity draw, List<GroupDto> groups, List<DrawMatchDto> matches) {
        SeparationRuleResolved sep = resolveSeparationRule(draw.getTournamentId(), null);
        if ("NONE".equals(sep.mode())) {
            return List.of();
        }
        Map<UUID, String> affiliations = seedingService.loadAffiliationsByRegistration(draw.getCategoryId(), sep.fieldKey());
        if (affiliations.isEmpty()) {
            return List.of();
        }
        List<String> warnings = new ArrayList<>();
        if (!groups.isEmpty()) {
            for (GroupDto g : groups) {
                Map<String, Integer> counts = new HashMap<>();
                for (GroupMemberDto m : g.memberItems()) {
                    String aff = affiliations.get(m.registrationId());
                    if (aff != null) counts.merge(aff, 1, Integer::sum);
                }
                for (var e : counts.entrySet()) {
                    if (e.getValue() > 1 && sep.groupMap().isEmpty()) {
                        warnings.add(g.name() + " contains " + e.getValue() + " entrants sharing '" + e.getKey()
                                + "' (complete separation exceeds available groups).");
                    }
                }
            }
        } else {
            for (DrawMatchDto m : matches) {
                if (m.roundNumber() != 1 || m.bye() || m.participants().size() < 2) continue;
                UUID r1 = m.participants().get(0).registrationId();
                UUID r2 = m.participants().get(1).registrationId();
                if (r1 == null || r2 == null) continue;
                String a1 = affiliations.get(r1);
                String a2 = affiliations.get(r2);
                if (a1 != null && a1.equals(a2)) {
                    warnings.add("Round-1 " + m.matchCode() + " pairs two entrants with '" + a1 + "'.");
                }
            }
        }
        return warnings;
    }

    private DrawMatchDto toMatchDto(MatchEntity m) {
        var dep = dependencyRepo.findBySourceMatchIdAndOutcomeType(m.getId(), "WINNER").orElse(null);
        var parts = participantRepo.findByMatchIdOrderBySlotNumberAsc(m.getId()).stream()
                .map(p -> new ParticipantSlotDto(p.getSlotNumber(), p.getRegistrationId(), p.getDisplayName(), p.getSeedNumber(), p.isBye()))
                .toList();
        return new DrawMatchDto(
                m.getId(), m.getMatchCode(), m.getGroupId(), m.getBracketStage(), m.getRoundNumber(), m.getRoundName(),
                m.getMatchOrder(), m.getStatus(), m.isBye(), m.getWinnerRegistrationId(), m.getScoreSummary(),
                dep != null ? dep.getTargetMatchId() : null,
                dep != null ? dep.getTargetSlot() : null,
                parts
        );
    }

    @Transactional(readOnly = true)
    public DrawReadinessDto getDrawReadiness(UUID orgId, UUID tournamentId, UUID categoryId) {
        Map<String, Object> catRow;
        try {
            catRow = jdbcTemplate.queryForMap("""
                    SELECT c.id, c.name, c.discipline, c.match_format, c.draw_format
                    FROM tournament_categories c
                    JOIN tournaments t ON t.id = c.tournament_id
                    WHERE c.id = ? AND c.tournament_id = ? AND t.organization_id = ?
                    """, categoryId, tournamentId, orgId);
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found in tournament.");
        }

        String catName = String.valueOf(catRow.get("name"));
        String discipline = String.valueOf(catRow.get("discipline"));
        String matchFormat = String.valueOf(catRow.get("match_format"));
        String defaultFormat = String.valueOf(catRow.get("draw_format"));

        List<Map<String, Object>> regRows = jdbcTemplate.queryForList("""
                SELECT r.id, r.registration_code, r.entry_type, r.status, r.team_id, r.partner_wanted,
                       COALESCE(tm.display_name, MIN(p.full_name), r.registration_code) AS participant_name
                FROM registrations r
                LEFT JOIN teams tm ON tm.id = r.team_id
                LEFT JOIN registration_participants rp ON rp.registration_id = r.id AND rp.active_flag = TRUE
                LEFT JOIN players p ON p.id = rp.player_id
                WHERE r.tournament_id = ? AND r.category_id = ? AND r.organization_id = ?
                  AND r.status NOT IN ('REJECTED', 'WITHDRAWN')
                GROUP BY r.id, r.registration_code, r.entry_type, r.status, r.team_id, r.partner_wanted, tm.display_name
                """, tournamentId, categoryId, orgId);

        int total = regRows.size();
        int pending = 0;
        List<IncompleteEntryDto> incomplete = new ArrayList<>();
        for (Map<String, Object> rr : regRows) {
            String status = String.valueOf(rr.get("status"));
            String entryType = String.valueOf(rr.get("entry_type"));
            Object teamId = rr.get("team_id");
            boolean partnerWanted = Boolean.TRUE.equals(rr.get("partner_wanted"));
            if (!"APPROVED".equals(status)) {
                pending++;
            }
            if ("DOUBLES".equalsIgnoreCase(entryType) && (teamId == null || partnerWanted)) {
                incomplete.add(new IncompleteEntryDto(
                        (UUID) rr.get("id"),
                        String.valueOf(rr.get("registration_code")),
                        String.valueOf(rr.get("participant_name")),
                        partnerWanted ? "Seeking doubles partner in Open Partner Pool" : "Missing confirmed partner"
                ));
            }
        }

        List<SeedingService.SeedingEntryDto> eligible = seedingService.listCategoryEntrantsWithSeeds(orgId, tournamentId, categoryId);
        int eligibleCount = eligible.size();
        int seededCount = (int) eligible.stream().filter(e -> e.seedNumber() != null).count();
        int bracketSize = eligibleCount >= 2 ? nextPowerOfTwo(eligibleCount) : 0;
        int requiredByes = eligibleCount >= 2 ? (bracketSize - eligibleCount) : 0;

        DrawEntity existingDraw = drawRepo.findByCategoryIdAndOrganizationId(categoryId, orgId).orElse(null);
        boolean hasExisting = existingDraw != null;
        String existingStatus = existingDraw != null ? existingDraw.getStatus() : null;
        boolean safeToRegenerate = existingDraw == null
                || ("DRAFT".equals(existingStatus) && !hasStartedOrCompletedMatches(existingDraw));

        List<String> guidance = new ArrayList<>();
        if (eligibleCount < 2) {
            guidance.add("At least 2 approved eligible participants/teams are required before generating a draw (currently " + eligibleCount + ").");
        } else if (requiredByes > 0) {
            guidance.add(eligibleCount + " participants fit into a " + bracketSize + "-slot Knockout bracket with "
                    + requiredByes + " BYE(s) automatically awarded to top seeds.");
        } else {
            guidance.add("Exact power of two (" + eligibleCount + " entrants) — zero BYEs required.");
        }
        if (pending > 0) {
            guidance.add(pending + " registration(s) are still Pending/Reserved and excluded until approved.");
        }
        if (!incomplete.isEmpty()) {
            guidance.add(incomplete.size() + " incomplete Doubles pair(s) are awaiting partners and automatically blocked from draws.");
        }
        if (seededCount > 0) {
            guidance.add(seededCount + " seed(s) configured — BWF mirrored seeding keeps top seeds separated until later rounds.");
        } else if (eligibleCount >= 4) {
            guidance.add("Optional: Auto-seed by ELO ranking points before generating so top contenders do not meet in Round 1.");
        }
        if (hasExisting) {
            guidance.add("PUBLISHED".equals(existingStatus)
                    ? "Draw is PUBLISHED and locked. Unlock with an audited reason before making adjustments."
                    : "A DRAFT draw exists. You can drag-and-drop slots or regenerate safely before publishing.");
        }

        return new DrawReadinessDto(
                categoryId, catName, discipline, matchFormat, defaultFormat,
                total, eligibleCount, pending, incomplete.size(), incomplete,
                bracketSize, requiredByes, seededCount, hasExisting, existingStatus,
                safeToRegenerate, eligibleCount >= 2, guidance
        );
    }

    @Transactional(readOnly = true)
    public byte[] generateDrawPdf(UUID orgId, UUID tournamentId, UUID categoryId, String pageSize) {
        Map<String, Object> tRow;
        try {
            tRow = jdbcTemplate.queryForMap("""
                    SELECT t.id, t.name, t.venue_name, t.city, t.start_date, t.end_date,
                           o.name AS org_name, o.logo_asset_id AS org_logo_asset_id
                    FROM tournaments t
                    JOIN organizations o ON o.id = t.organization_id
                    WHERE t.id = ? AND t.organization_id = ?
                    """, tournamentId, orgId);
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found.");
        }

        byte[] orgLogoBytes = null;
        UUID orgLogoId = (UUID) tRow.get("org_logo_asset_id");
        if (orgLogoId != null) {
            try {
                orgLogoBytes = fileAssetHelper.loadOwnedAsset(orgId, orgLogoId).bytes();
            } catch (Exception ignored) {
                orgLogoBytes = null;
            }
        }

        List<Map<String, Object>> cats = categoryId != null
                ? jdbcTemplate.queryForList("""
                        SELECT id, name, discipline, match_format
                        FROM tournament_categories
                        WHERE id = ? AND tournament_id = ?
                        """, categoryId, tournamentId)
                : jdbcTemplate.queryForList("""
                        SELECT id, name, discipline, match_format
                        FROM tournament_categories
                        WHERE tournament_id = ?
                        ORDER BY sort_order ASC, name ASC
                        """, tournamentId);

        List<DrawPdfGenerator.CategoryDrawPdfSection> sections = new ArrayList<>();
        for (Map<String, Object> c : cats) {
            UUID cid = (UUID) c.get("id");
            DrawViewDto draw = getDraw(orgId, tournamentId, cid);
            if (draw == null) continue;

            Map<UUID, DrawPdfGenerator.ScheduleInfo> schMap = new HashMap<>();
            jdbcTemplate.query("""
                    SELECT m.id AS match_id, ct.name AS court_name,
                           TO_CHAR(ms.scheduled_start AT TIME ZONE 'UTC', 'DD Mon HH24:MI') AS planned_txt
                    FROM matches m
                    LEFT JOIN match_operations mo ON mo.match_id = m.id
                    LEFT JOIN match_schedules ms ON ms.match_id = m.id AND ms.status <> 'CANCELLED'
                    LEFT JOIN courts ct ON ct.id = COALESCE(mo.court_id, ms.court_id)
                    WHERE m.draw_version_id = (SELECT current_version_id FROM draws WHERE id = ?)
                    """, rs -> {
                UUID mid = rs.getObject("match_id", UUID.class);
                schMap.put(mid, new DrawPdfGenerator.ScheduleInfo(rs.getString("court_name"), rs.getString("planned_txt")));
            }, draw.id());

            Integer totalReg = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM registrations WHERE category_id = ? AND status NOT IN ('REJECTED', 'WITHDRAWN')",
                    Integer.class, cid);
            Integer approvedReg = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM registrations WHERE category_id = ? AND status = 'APPROVED' AND partner_wanted = FALSE",
                    Integer.class, cid);
            int seedCount = (int) draw.matches().stream()
                    .flatMap(m -> m.participants().stream())
                    .filter(p -> p.seedNumber() != null && p.registrationId() != null)
                    .map(ParticipantSlotDto::registrationId)
                    .distinct()
                    .count();
            int byeCount = (int) draw.matches().stream()
                    .filter(m -> m.roundNumber() == 1 && m.bye())
                    .count();

            sections.add(new DrawPdfGenerator.CategoryDrawPdfSection(
                    String.valueOf(c.get("name")),
                    String.valueOf(c.get("discipline")),
                    String.valueOf(c.get("match_format")),
                    totalReg != null ? totalReg : 0,
                    approvedReg != null ? approvedReg : 0,
                    seedCount,
                    byeCount,
                    draw,
                    schMap
            ));
        }

        String venue = tRow.get("venue_name") != null ? String.valueOf(tRow.get("venue_name")) : "";
        String city = tRow.get("city") != null ? String.valueOf(tRow.get("city")) : "";
        String venueFull = venue.isBlank() ? city : (city.isBlank() ? venue : venue + ", " + city);
        Object sd = tRow.get("start_date");
        Object ed = tRow.get("end_date");
        String dates = sd != null ? (ed != null ? sd + " to " + ed : String.valueOf(sd)) : "Dates TBA";

        return DrawPdfGenerator.generatePdf(new DrawPdfGenerator.TournamentDrawPdfSpec(
                String.valueOf(tRow.get("org_name")),
                String.valueOf(tRow.get("name")),
                venueFull,
                dates,
                pageSize,
                orgLogoBytes,
                null,
                sections
        ));
    }

    private int nextPowerOfTwo(int n) {
        int p = 1;
        while (p < n) p <<= 1;
        return p;
    }

    private boolean hasStartedOrCompletedMatches(DrawEntity draw) {
        return matchRepo.findByDrawVersionIdOrderByRoundNumberAscMatchOrderAsc(draw.getCurrentVersionId()).stream()
                .anyMatch(m -> !m.isBye() && Set.of("LIVE", "COMPLETED", "SUSPENDED").contains(m.getStatus()));
    }
}
