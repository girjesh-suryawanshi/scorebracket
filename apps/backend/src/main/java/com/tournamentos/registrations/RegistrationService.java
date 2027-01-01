package com.tournamentos.registrations;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tournamentos.audit.AuditService;
import com.tournamentos.players.PlayerService;
import com.tournamentos.shared.MarketingCouponHelper;
import com.tournamentos.teams.TeamService;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

@Service
public class RegistrationService {

    private final RegistrationRepository regRepo;
    private final RegistrationParticipantRepository participantRepo;
    private final EligibilityRecordRepository eligibilityRepo;
    private final WaitlistEntryRepository waitlistRepo;
    private final CheckInRecordRepository checkInRepo;
    private final PlayerService playerService;
    private final TeamService teamService;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;
    private final MarketingCouponHelper couponHelper;
    private final DynamicRegistrationFormService dynamicFormService;
    private final TournamentRegistrationRuleService ruleService;
    private final ObjectMapper objectMapper;
    private final PlatformTransactionManager transactionManager;

    RegistrationService(
            RegistrationRepository regRepo,
            RegistrationParticipantRepository participantRepo,
            EligibilityRecordRepository eligibilityRepo,
            WaitlistEntryRepository waitlistRepo,
            CheckInRecordRepository checkInRepo,
            PlayerService playerService,
            TeamService teamService,
            AuditService auditService,
            JdbcTemplate jdbcTemplate,
            MarketingCouponHelper couponHelper,
            DynamicRegistrationFormService dynamicFormService,
            TournamentRegistrationRuleService ruleService,
            ObjectMapper objectMapper,
            PlatformTransactionManager transactionManager
    ) {
        this.regRepo = regRepo;
        this.participantRepo = participantRepo;
        this.eligibilityRepo = eligibilityRepo;
        this.waitlistRepo = waitlistRepo;
        this.checkInRepo = checkInRepo;
        this.playerService = playerService;
        this.teamService = teamService;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
        this.couponHelper = couponHelper;
        this.dynamicFormService = dynamicFormService;
        this.ruleService = ruleService;
        this.objectMapper = objectMapper;
        this.transactionManager = transactionManager;
    }

    public record BulkRegistrationActionRequest(
            String action,
            String scope,
            List<UUID> registrationIds,
            String reason,
            UUID categoryIdFilter
    ) {}

    public record BulkFailureItemDto(
            UUID registrationId,
            String registrationCode,
            String participantName,
            String reason
    ) {}

    public record BulkActionResultDto(
            String action,
            int totalTargeted,
            int succeeded,
            int failed,
            List<BulkFailureItemDto> failures,
            String summary
    ) {}

    public record RegistrationDto(
            UUID id,
            UUID organizationId,
            UUID tournamentId,
            UUID categoryId,
            String categoryName,
            String discipline,
            String registrationCode,
            String entryType,
            String displayParticipant,
            String teamName,
            UUID player1Id,
            UUID player2Id,
            String player1Name,
            String player2Name,
            String playerEmail,
            String playerPhone,
            UUID teamId,
            String partnershipStatus,
            String status,
            String paymentStatus,
            long entryFeeMinor,
            String currency,
            boolean checkedIn,
            Long waitlistPosition,
            Instant reservationExpiresAt,
            Instant createdAt,
            List<DynamicRegistrationFormService.SubmittedCustomValueDto> customValues,
            boolean partnerWanted,
            String partnerNotes
    ) {}

    public record CreateRegistrationRequest(
            @NotNull UUID categoryId,
            @NotNull UUID playerId,
            UUID partnerPlayerId,
            Boolean autoConfirmPartner,
            String couponCode,
            List<DynamicRegistrationFormService.CustomValueInput> customValues,
            Boolean partnerWanted,
            String partnerNotes,
            String teamName,
            List<DynamicRegistrationFormService.CustomValueInput> partnerCustomValues
    ) {
        public CreateRegistrationRequest(UUID categoryId, UUID playerId, UUID partnerPlayerId, Boolean autoConfirmPartner) {
            this(categoryId, playerId, partnerPlayerId, autoConfirmPartner, null, null, null, null, null, null);
        }

        public CreateRegistrationRequest(UUID categoryId, UUID playerId, UUID partnerPlayerId, Boolean autoConfirmPartner, String couponCode) {
            this(categoryId, playerId, partnerPlayerId, autoConfirmPartner, couponCode, null, null, null, null, null);
        }

        public CreateRegistrationRequest(
                UUID categoryId,
                UUID playerId,
                UUID partnerPlayerId,
                Boolean autoConfirmPartner,
                String couponCode,
                List<DynamicRegistrationFormService.CustomValueInput> customValues
        ) {
            this(categoryId, playerId, partnerPlayerId, autoConfirmPartner, couponCode, customValues, null, null, null, null);
        }

        public CreateRegistrationRequest(
                UUID categoryId,
                UUID playerId,
                UUID partnerPlayerId,
                Boolean autoConfirmPartner,
                String couponCode,
                List<DynamicRegistrationFormService.CustomValueInput> customValues,
                Boolean partnerWanted,
                String partnerNotes
        ) {
            this(categoryId, playerId, partnerPlayerId, autoConfirmPartner, couponCode, customValues, partnerWanted, partnerNotes, null, null);
        }

        public CreateRegistrationRequest(
                UUID categoryId,
                UUID playerId,
                UUID partnerPlayerId,
                Boolean autoConfirmPartner,
                String couponCode,
                List<DynamicRegistrationFormService.CustomValueInput> customValues,
                Boolean partnerWanted,
                String partnerNotes,
                String teamName
        ) {
            this(categoryId, playerId, partnerPlayerId, autoConfirmPartner, couponCode, customValues, partnerWanted, partnerNotes, teamName, null);
        }
    }

    public record ManualPlayerEnrollmentRequest(
            @NotNull UUID categoryId,
            UUID existingPlayerId,
            String fullName,
            String email,
            String phone,
            String gender,
            LocalDate dateOfBirth,
            String clubName,
            String city,
            String country,
            String guardianName,
            String guardianPhone,
            String guardianEmail,
            String playingHand,
            String baiId,
            UUID photoAssetId,
            UUID existingPartnerPlayerId,
            String partnerFullName,
            String partnerEmail,
            String partnerPhone,
            String partnerGender,
            LocalDate partnerDateOfBirth,
            String teamName,
            Boolean partnerWanted,
            String partnerNotes,
            String couponCode,
            List<DynamicRegistrationFormService.CustomValueInput> customValues,
            String partnerClubName,
            UUID partnerPhotoAssetId,
            List<DynamicRegistrationFormService.CustomValueInput> partnerCustomValues
    ) {
        public ManualPlayerEnrollmentRequest(
                UUID categoryId, UUID existingPlayerId, String fullName, String email, String phone,
                String gender, LocalDate dateOfBirth, String clubName, String city, String country,
                String guardianName, String guardianPhone, String guardianEmail, String playingHand, String baiId,
                UUID photoAssetId, UUID existingPartnerPlayerId, String partnerFullName, String partnerEmail,
                String partnerPhone, String partnerGender, LocalDate partnerDateOfBirth, String teamName,
                Boolean partnerWanted, String partnerNotes, String couponCode,
                List<DynamicRegistrationFormService.CustomValueInput> customValues
        ) {
            this(categoryId, existingPlayerId, fullName, email, phone, gender, dateOfBirth, clubName, city, country,
                    guardianName, guardianPhone, guardianEmail, playingHand, baiId, photoAssetId, existingPartnerPlayerId,
                    partnerFullName, partnerEmail, partnerPhone, partnerGender, partnerDateOfBirth, teamName,
                    partnerWanted, partnerNotes, couponCode, customValues, null, null, null);
        }
    }

    public record UpdateDoublesTeamRequest(
            @NotNull UUID playerId,
            @NotNull UUID partnerPlayerId,
            String teamName
    ) {}

    public record WithdrawalRequestDto(
            UUID id,
            UUID registrationId,
            String registrationCode,
            String participantName,
            String categoryName,
            String reason,
            String status,
            Instant requestedAt,
            Instant reviewedAt
    ) {}

    @Transactional(readOnly = true)
    public List<RegistrationDto> listForTournament(UUID orgId, UUID tournamentId, String statusFilter, UUID categoryId) {
        return listForTournament(orgId, tournamentId, statusFilter, categoryId, null);
    }

    @Transactional(readOnly = true)
    public List<RegistrationDto> listForTournament(UUID orgId, UUID tournamentId, String statusFilter, UUID categoryId, String query) {
        String st = statusFilter == null ? "" : statusFilter.trim().toUpperCase(Locale.ROOT);
        String qLower = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        Map<UUID, List<DynamicRegistrationFormService.SubmittedCustomValueDto>> customMap =
                dynamicFormService.loadValuesByRegistrationIds(orgId, tournamentId);
        return regRepo.findByTournamentIdOrderByCreatedAtDesc(tournamentId).stream()
                .filter(r -> orgId.equals(r.getOrganizationId()))
                .filter(r -> st.isEmpty() || "ALL".equals(st) || st.equals(r.getStatus()))
                .filter(r -> categoryId == null || categoryId.equals(r.getCategoryId()))
                .map(r -> toDto(r, customMap.getOrDefault(r.getId(), List.of())))
                .filter(dto -> qLower.isEmpty() || matchesSearch(dto, qLower))
                .toList();
    }

    @Transactional(readOnly = true)
    public RegistrationDto getRegistration(UUID orgId, UUID tournamentId, UUID registrationId) {
        RegistrationEntity entity = regRepo.findByIdAndOrganizationIdAndTournamentId(registrationId, orgId, tournamentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Registration not found."));
        return toDto(entity);
    }

    /**
     * Transactional capacity-safe entry registration with pessimistic row lock on tournament_categories.
     */
    @Transactional
    public RegistrationDto register(UUID orgId, UUID tournamentId, UUID actorUserId, CreateRegistrationRequest req) {
        Map<String, Object> catRow;
        try {
            catRow = jdbcTemplate.queryForMap(
                    """
                    SELECT c.id, c.name, c.discipline, c.gender, c.age_group, c.match_format, c.max_entries, c.entry_fee_minor, c.currency, c.status,
                           c.eligibility_rules_json, t.allow_waitlist, t.duplicate_rule, t.unique_identity_rule_json
                    FROM tournament_categories c
                    JOIN tournaments t ON t.id = c.tournament_id
                    WHERE c.id = ? AND c.tournament_id = ? AND t.organization_id = ?
                    FOR UPDATE OF c
                    """,
                    req.categoryId(),
                    tournamentId,
                    orgId
            );
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found in tournament.");
        }

        String catStatus = String.valueOf(catRow.get("status"));
        if (!"ACTIVE".equals(catStatus)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Category is not open for registration.");
        }

        String catName = String.valueOf(catRow.get("name"));
        String discipline = String.valueOf(catRow.get("discipline"));
        String catGender = String.valueOf(catRow.get("gender"));
        String ageGroup = String.valueOf(catRow.get("age_group"));
        String matchFormat = String.valueOf(catRow.get("match_format"));
        String eligibilityRulesJson = catRow.get("eligibility_rules_json") != null ? String.valueOf(catRow.get("eligibility_rules_json")) : null;
        int maxEntries = ((Number) catRow.get("max_entries")).intValue();
        long feeMinor = ((Number) catRow.get("entry_fee_minor")).longValue();
        boolean allowWaitlist = Boolean.TRUE.equals(catRow.get("allow_waitlist"));
        String duplicateRule = catRow.get("duplicate_rule") != null ? String.valueOf(catRow.get("duplicate_rule")) : "PLAYER_CATEGORY";
        String uniqueIdentityRuleJson = catRow.get("unique_identity_rule_json") != null ? String.valueOf(catRow.get("unique_identity_rule_json")) : "";
        if (uniqueIdentityRuleJson.contains("\"enabled\":true") && "EMAIL_TOURNAMENT".equalsIgnoreCase(duplicateRule)) {
            duplicateRule = "PLAYER_CATEGORY";
        }

        boolean maskPii = actorUserId == null;
        boolean bypassAgeCriteria = ruleService.isCategoryAgeBypassed(orgId, tournamentId, req.categoryId());
        playerService.verifyPlayerCategoryEligibility(orgId, req.playerId(), ageGroup, discipline, bypassAgeCriteria);
        var p1Dto = playerService.getPlayer(orgId, req.playerId());
        dynamicFormService.verifyCustomEligibilityRules(p1Dto.gender(), p1Dto.dateOfBirth(), eligibilityRulesJson, bypassAgeCriteria);
        if ("DOUBLES".equals(matchFormat)) {
            assertNoDuplicateDoublesPartner(req.categoryId(), req.playerId(), p1Dto.email(), p1Dto.phone());
        }
        enforceDuplicateRule(orgId, tournamentId, req.categoryId(), req.playerId(), duplicateRule, "Player");
        ruleService.validateCategoryParticipationLimits(orgId, tournamentId, req.categoryId(), req.playerId(), null, "Player", maskPii);

        UUID teamId = null;
        boolean seekingPartner = false;
        if ("DOUBLES".equals(matchFormat)) {
            if (req.partnerPlayerId() == null) {
                if (Boolean.TRUE.equals(req.partnerWanted())) {
                    seekingPartner = true;
                    validateSingleGenderCompatibility(catName, discipline, catGender, p1Dto.gender(), p1Dto.fullName());
                } else {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Doubles category requires partnerPlayerId or partnerWanted=true.");
                }
            } else {
                if (req.playerId().equals(req.partnerPlayerId())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Player 1 and Partner must be two distinct players.");
                }
                playerService.verifyPlayerCategoryEligibility(orgId, req.partnerPlayerId(), ageGroup, discipline, bypassAgeCriteria);
                var p2Dto = playerService.getPlayer(orgId, req.partnerPlayerId());
                dynamicFormService.verifyCustomEligibilityRules(p2Dto.gender(), p2Dto.dateOfBirth(), eligibilityRulesJson, bypassAgeCriteria);
                assertNoDuplicateDoublesPartner(req.categoryId(), req.partnerPlayerId(), p2Dto.email(), p2Dto.phone());
                enforceDuplicateRule(orgId, tournamentId, req.categoryId(), req.partnerPlayerId(), duplicateRule, "Partner player");
                ruleService.validateCategoryParticipationLimits(orgId, tournamentId, req.categoryId(), req.partnerPlayerId(), null, "Partner player", maskPii);
                validateDoublesGenderPairing(catName, discipline, catGender, p1Dto.gender(), p2Dto.gender());
                var team = teamService.createDoublesPair(
                        orgId, tournamentId, req.categoryId(),
                        req.playerId(), req.partnerPlayerId(),
                        req.teamName(),
                        req.autoConfirmPartner() == null || req.autoConfirmPartner(),
                        actorUserId
                );
                teamId = team.id();
            }
        } else {
            validateSingleGenderCompatibility(catName, discipline, catGender, p1Dto.gender(), p1Dto.fullName());
            if (req.partnerPlayerId() != null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Singles category does not accept partnerPlayerId.");
            }
        }

        Long occupiedObj = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*) FROM registrations
                WHERE category_id = ?
                  AND status IN ('APPROVED', 'RESERVED', 'PENDING')
                  AND (reservation_expires_at IS NULL OR reservation_expires_at > NOW())
                """,
                Long.class,
                req.categoryId()
        );
        long occupied = occupiedObj != null ? occupiedObj : 0L;

        Instant now = Instant.now();
        UUID registrationId = UUID.randomUUID();
        long effectiveFeeMinor = feeMinor;
        String appliedCoupon = null;
        if (feeMinor > 0 && req.couponCode() != null && !req.couponCode().isBlank()) {
            var eval = couponHelper.redeemCoupon(req.couponCode(), "ENTRY_FEE", orgId, actorUserId, registrationId, feeMinor);
            effectiveFeeMinor = eval.finalAmountMinor();
            appliedCoupon = eval.code();
        }

        String initialStatus;
        String paymentStatus = effectiveFeeMinor > 0 ? "UNPAID" : (appliedCoupon != null ? "WAIVED_BY_COUPON" : "NOT_REQUIRED");
        Instant reservationExpires = null;

        if (occupied < maxEntries) {
            if (effectiveFeeMinor > 0) {
                initialStatus = "RESERVED";
                reservationExpires = now.plus(15, ChronoUnit.MINUTES);
            } else {
                initialStatus = "APPROVED";
            }
        } else if (allowWaitlist) {
            initialStatus = "WAITLISTED";
        } else {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Category capacity is full.");
        }

        String regCode = "REG-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
        RegistrationEntity entity = new RegistrationEntity(
                registrationId,
                orgId,
                tournamentId,
                req.categoryId(),
                teamId,
                regCode,
                matchFormat,
                initialStatus,
                paymentStatus,
                reservationExpires,
                now
        );
        if (seekingPartner) {
            String notes = req.partnerNotes() != null ? req.partnerNotes().trim() : null;
            entity.setPartnerWanted(true, notes != null && notes.length() > 200 ? notes.substring(0, 200) : notes);
        }
        RegistrationEntity saved = regRepo.saveAndFlush(entity);

        participantRepo.saveAndFlush(new RegistrationParticipantEntity(
                UUID.randomUUID(), saved.getId(), req.categoryId(), req.playerId(), now
        ));
        eligibilityRepo.save(new EligibilityRecordEntity(
                UUID.randomUUID(), saved.getId(), req.playerId(), false, false,
                "APPROVED".equals(initialStatus) ? "APPROVED" : "PENDING"
        ));
        if (req.partnerPlayerId() != null) {
            participantRepo.saveAndFlush(new RegistrationParticipantEntity(
                    UUID.randomUUID(), saved.getId(), req.categoryId(), req.partnerPlayerId(), now
            ));
            eligibilityRepo.save(new EligibilityRecordEntity(
                    UUID.randomUUID(), saved.getId(), req.partnerPlayerId(), false, false,
                    "APPROVED".equals(initialStatus) ? "APPROVED" : "PENDING"
            ));
        }

        if ("WAITLISTED".equals(initialStatus)) {
            long nextSeq = waitlistRepo.countByCategoryId(req.categoryId()) + 1;
            waitlistRepo.saveAndFlush(new WaitlistEntryEntity(
                    UUID.randomUUID(), req.categoryId(), saved.getId(), nextSeq, now
            ));
        }

        dynamicFormService.validateAndSaveSubmission(orgId, tournamentId, req.categoryId(), saved.getId(), req.playerId(), req.customValues());

        // Sync custom values & uploaded photo onto the organization's player record, then enforce & lock Unique Identity
        syncPlayerCustomMetadata(orgId, req.playerId(), req.customValues());
        ruleService.validateAndLockUniqueIdentity(
                orgId, tournamentId, req.categoryId(), saved.getId(), req.playerId(), req.customValues(), "Player", maskPii
        );
        if (req.partnerPlayerId() != null) {
            boolean hasPartnerCustom = req.partnerCustomValues() != null && !req.partnerCustomValues().isEmpty();
            if (hasPartnerCustom) {
                dynamicFormService.savePartnerSubmission(
                        orgId, tournamentId, req.categoryId(), saved.getId(), req.partnerPlayerId(), req.partnerCustomValues()
                );
                syncPlayerCustomMetadata(orgId, req.partnerPlayerId(), req.partnerCustomValues());
            }
            List<DynamicRegistrationFormService.CustomValueInput> partnerRuleCustom =
                    hasPartnerCustom ? req.partnerCustomValues() : req.customValues();
            ruleService.validateAndLockUniqueIdentity(
                    orgId, tournamentId, req.categoryId(), saved.getId(), req.partnerPlayerId(), partnerRuleCustom, "Partner player", maskPii
            );
        }

        auditService.record(orgId, actorUserId, "REGISTRATION_" + initialStatus, "REGISTRATION", saved.getId().toString(), null);
        return toDto(saved);
    }

    /**
     * Synchronized manual Add Player + Tournament Enrollment endpoint sharing full validation with Public Registration.
     */
    @Transactional
    public RegistrationDto registerManualWithPlayer(UUID orgId, UUID tournamentId, UUID actorUserId, ManualPlayerEnrollmentRequest req) {
        if (req == null || req.categoryId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "categoryId is required.");
        }
        UUID p1Id = req.existingPlayerId();
        if (p1Id == null) {
            if (req.fullName() == null || req.fullName().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Player full name is required.");
            }
            String gender = (req.gender() == null || req.gender().isBlank()) ? "MALE" : req.gender().trim().toUpperCase(Locale.ROOT);
            String customJson = serializeCustomValuesMap(req.customValues());
            var created = playerService.create(orgId, actorUserId, new PlayerService.CreatePlayerRequest(
                    req.fullName().trim(),
                    req.email(),
                    req.phone(),
                    gender,
                    req.dateOfBirth(),
                    req.clubName(),
                    req.city(),
                    req.country() != null && !req.country().isBlank() ? req.country().trim() : "India",
                    req.guardianName(),
                    req.guardianPhone(),
                    req.guardianEmail(),
                    req.playingHand(),
                    req.baiId(),
                    0,
                    true,
                    customJson,
                    req.photoAssetId()
            ));
            p1Id = created.id();
        } else if (req.photoAssetId() != null || (req.customValues() != null && !req.customValues().isEmpty())) {
            playerService.syncCustomAttributesAndPhoto(orgId, p1Id, serializeCustomValuesMap(req.customValues()), req.photoAssetId());
        }

        UUID p2Id = req.existingPartnerPlayerId();
        if (p2Id == null && req.partnerFullName() != null && !req.partnerFullName().isBlank()) {
            String p2Gender = (req.partnerGender() == null || req.partnerGender().isBlank())
                    ? (req.gender() != null ? req.gender() : "MALE")
                    : req.partnerGender().trim().toUpperCase(Locale.ROOT);
            String p2Club = (req.partnerClubName() != null && !req.partnerClubName().isBlank())
                    ? req.partnerClubName().trim()
                    : req.clubName();
            String p2CustomJson = serializeCustomValuesMap(req.partnerCustomValues());
            var createdPartner = playerService.create(orgId, actorUserId, new PlayerService.CreatePlayerRequest(
                    req.partnerFullName().trim(),
                    req.partnerEmail(),
                    req.partnerPhone(),
                    p2Gender,
                    req.partnerDateOfBirth(),
                    p2Club,
                    req.city(),
                    req.country() != null && !req.country().isBlank() ? req.country().trim() : "India",
                    null,
                    null,
                    null,
                    "RIGHT",
                    null,
                    0,
                    true,
                    p2CustomJson,
                    req.partnerPhotoAssetId()
            ));
            p2Id = createdPartner.id();
        } else if (p2Id != null && (req.partnerPhotoAssetId() != null || (req.partnerCustomValues() != null && !req.partnerCustomValues().isEmpty()))) {
            playerService.syncCustomAttributesAndPhoto(
                    orgId, p2Id, serializeCustomValuesMap(req.partnerCustomValues()), req.partnerPhotoAssetId()
            );
        }

        return register(orgId, tournamentId, actorUserId, new CreateRegistrationRequest(
                req.categoryId(),
                p1Id,
                p2Id,
                true,
                req.couponCode(),
                req.customValues(),
                req.partnerWanted(),
                req.partnerNotes(),
                req.teamName(),
                req.partnerCustomValues()
        ));
    }

    public BulkActionResultDto bulkAction(
            UUID orgId,
            UUID tournamentId,
            UUID actorUserId,
            BulkRegistrationActionRequest req
    ) {
        if (req == null || req.action() == null || req.action().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "action (APPROVE or REJECT) is required.");
        }
        String action = req.action().trim().toUpperCase(Locale.ROOT);
        if (!"APPROVE".equals(action) && !"REJECT".equals(action)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bulk action must be APPROVE or REJECT.");
        }
        String scope = req.scope() != null ? req.scope().trim().toUpperCase(Locale.ROOT) : "SELECTED";

        List<UUID> targets;
        if ("ALL_PENDING".equals(scope)) {
            targets = jdbcTemplate.queryForList(
                    req.categoryIdFilter() != null
                            ? "SELECT id FROM registrations WHERE organization_id = ? AND tournament_id = ? AND category_id = ? AND status IN ('PENDING', 'WAITLISTED') ORDER BY created_at ASC"
                            : "SELECT id FROM registrations WHERE organization_id = ? AND tournament_id = ? AND status IN ('PENDING', 'WAITLISTED') ORDER BY created_at ASC",
                    UUID.class,
                    req.categoryIdFilter() != null
                            ? new Object[]{orgId, tournamentId, req.categoryIdFilter()}
                            : new Object[]{orgId, tournamentId}
            );
        } else {
            if (req.registrationIds() == null || req.registrationIds().isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select at least one registration for bulk action.");
            }
            targets = req.registrationIds().stream().distinct().toList();
        }

        if (targets.isEmpty()) {
            return new BulkActionResultDto(action, 0, 0, 0, List.of(), "No eligible registrations matched the bulk selection.");
        }

        TransactionTemplate txTemplate = new TransactionTemplate(transactionManager);
        txTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);

        int succeeded = 0;
        List<BulkFailureItemDto> failures = new ArrayList<>();
        for (UUID regId : targets) {
            try {
                txTemplate.executeWithoutResult(status -> {
                    if ("APPROVE".equals(action)) {
                        approveSingleInCurrentTx(orgId, tournamentId, regId, actorUserId);
                    } else {
                        rejectSingleInCurrentTx(orgId, tournamentId, regId, actorUserId, req.reason());
                    }
                });
                succeeded++;
            } catch (Exception ex) {
                String code = regId.toString().substring(0, 8);
                String name = "Participant";
                try {
                    var info = getRegistration(orgId, tournamentId, regId);
                    code = info.registrationCode();
                    name = info.displayParticipant();
                } catch (Exception ignored) {
                }
                String reason = ex instanceof ResponseStatusException rse && rse.getReason() != null
                        ? rse.getReason()
                        : (ex.getMessage() != null ? ex.getMessage() : "Validation failed");
                failures.add(new BulkFailureItemDto(regId, code, name, reason));
            }
        }

        String summary = succeeded + " of " + targets.size() + " registrations "
                + ("APPROVE".equals(action) ? "approved" : "rejected")
                + (failures.isEmpty() ? "." : (" (" + failures.size() + " failed)."));
        auditService.record(orgId, actorUserId, "REGISTRATION_BULK_" + action + "D", "TOURNAMENT", tournamentId.toString(),
                "{\"total\":" + targets.size() + ",\"succeeded\":" + succeeded + ",\"failed\":" + failures.size() + "}");
        return new BulkActionResultDto(action, targets.size(), succeeded, failures.size(), failures, summary);
    }

    private void approveSingleInCurrentTx(UUID orgId, UUID tournamentId, UUID registrationId, UUID actorUserId) {
        RegistrationEntity reg = findOwned(orgId, tournamentId, registrationId);
        if ("REJECTED".equals(reg.getStatus()) || "WITHDRAWN".equals(reg.getStatus()) || "CANCELLED".equals(reg.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot approve registration with status " + reg.getStatus() + ".");
        }
        Map<String, Object> catInfo = jdbcTemplate.queryForMap(
                "SELECT discipline, age_group, eligibility_rules_json, match_format, name, gender FROM tournament_categories WHERE id = ?",
                reg.getCategoryId()
        );
        String discipline = String.valueOf(catInfo.get("discipline"));
        String ageGroup = String.valueOf(catInfo.get("age_group"));
        String eligJson = catInfo.get("eligibility_rules_json") != null ? String.valueOf(catInfo.get("eligibility_rules_json")) : null;

        List<RegistrationParticipantEntity> activeParts = participantRepo.findByRegistrationId(registrationId).stream()
                .filter(RegistrationParticipantEntity::isActiveFlag)
                .toList();
        if ("DOUBLES".equalsIgnoreCase(reg.getEntryType()) && activeParts.size() < 2) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Doubles registration is missing a confirmed partner.");
        }
        boolean bypassAge = ruleService.isCategoryAgeBypassed(orgId, tournamentId, reg.getCategoryId());
        for (var part : activeParts) {
            playerService.verifyPlayerCategoryEligibility(orgId, part.getPlayerId(), ageGroup, discipline, bypassAge);
            var pDto = playerService.getPlayer(orgId, part.getPlayerId());
            dynamicFormService.verifyCustomEligibilityRules(pDto.gender(), pDto.dateOfBirth(), eligJson, bypassAge);
            ruleService.validateCategoryParticipationLimits(
                    orgId, tournamentId, reg.getCategoryId(), part.getPlayerId(), registrationId, pDto.fullName(), false
            );
        }
        Instant now = Instant.now();
        reg.approve(actorUserId, now);
        regRepo.saveAndFlush(reg);
        for (EligibilityRecordEntity el : eligibilityRepo.findByRegistrationId(registrationId)) {
            el.markReviewed("APPROVED", actorUserId, now);
            eligibilityRepo.save(el);
        }
        auditService.record(orgId, actorUserId, "REGISTRATION_APPROVED", "REGISTRATION", registrationId.toString(), null);
    }

    private void rejectSingleInCurrentTx(UUID orgId, UUID tournamentId, UUID registrationId, UUID actorUserId, String reason) {
        RegistrationEntity reg = findOwned(orgId, tournamentId, registrationId);
        Instant now = Instant.now();
        boolean freedSlot = OCCUPIED_STATUSES.contains(reg.getStatus());
        if (reason != null && !reason.isBlank()) {
            reg.setPartnerWanted(false, reason.trim().length() > 190 ? reason.trim().substring(0, 190) : reason.trim());
        }
        reg.reject(now);
        regRepo.saveAndFlush(reg);
        deactivateParticipants(registrationId);
        if (freedSlot) {
            promoteNextWaitlisted(reg.getCategoryId(), now, actorUserId);
        }
        auditService.record(orgId, actorUserId, "REGISTRATION_REJECTED", "REGISTRATION", registrationId.toString(), null);
    }

    @Transactional
    public RegistrationDto approve(UUID orgId, UUID tournamentId, UUID registrationId, UUID actorUserId) {
        RegistrationEntity reg = findOwned(orgId, tournamentId, registrationId);
        for (var part : participantRepo.findByRegistrationId(registrationId)) {
            if (part.isActiveFlag()) {
                ruleService.validateCategoryParticipationLimits(
                        orgId, tournamentId, reg.getCategoryId(), part.getPlayerId(), registrationId, "Participant", false
                );
            }
        }
        Instant now = Instant.now();
        reg.approve(actorUserId, now);
        regRepo.saveAndFlush(reg);
        for (EligibilityRecordEntity el : eligibilityRepo.findByRegistrationId(registrationId)) {
            el.markReviewed("APPROVED", actorUserId, now);
            eligibilityRepo.save(el);
        }
        auditService.record(orgId, actorUserId, "REGISTRATION_APPROVED", "REGISTRATION", registrationId.toString(), null);
        return toDto(reg);
    }

    @Transactional
    public RegistrationDto reject(UUID orgId, UUID tournamentId, UUID registrationId, UUID actorUserId) {
        RegistrationEntity reg = findOwned(orgId, tournamentId, registrationId);
        Instant now = Instant.now();
        boolean freedSlot = OCCUPIED_STATUSES.contains(reg.getStatus());
        reg.reject(now);
        regRepo.saveAndFlush(reg);
        deactivateParticipants(registrationId);
        if (freedSlot) {
            promoteNextWaitlisted(reg.getCategoryId(), now, actorUserId);
        }
        auditService.record(orgId, actorUserId, "REGISTRATION_REJECTED", "REGISTRATION", registrationId.toString(), null);
        return toDto(reg);
    }

    @Transactional
    public RegistrationDto withdraw(UUID orgId, UUID tournamentId, UUID registrationId, UUID actorUserId) {
        RegistrationEntity reg = findOwned(orgId, tournamentId, registrationId);
        Instant now = Instant.now();
        boolean freedSlot = OCCUPIED_STATUSES.contains(reg.getStatus());
        reg.withdraw(now);
        regRepo.saveAndFlush(reg);
        deactivateParticipants(registrationId);
        if (freedSlot) {
            promoteNextWaitlisted(reg.getCategoryId(), now, actorUserId);
        }
        auditService.record(orgId, actorUserId, "REGISTRATION_WITHDRAWN", "REGISTRATION", registrationId.toString(), null);
        return toDto(reg);
    }

    @Transactional
    public RegistrationDto confirmPartner(UUID orgId, UUID tournamentId, UUID registrationId, UUID actorUserId) {
        RegistrationEntity reg = findOwned(orgId, tournamentId, registrationId);
        if (reg.getTeamId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Registration has no doubles team.");
        }
        teamService.confirmPartner(orgId, reg.getTeamId(), actorUserId);
        return toDto(reg);
    }

    @Transactional
    public RegistrationDto checkIn(UUID orgId, UUID tournamentId, UUID registrationId, UUID actorUserId, String notes) {
        RegistrationEntity reg = findOwned(orgId, tournamentId, registrationId);
        if (!"APPROVED".equals(reg.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only APPROVED registrations can check in.");
        }
        if (!checkInRepo.existsByRegistrationId(registrationId)) {
            checkInRepo.saveAndFlush(new CheckInRecordEntity(
                    UUID.randomUUID(), registrationId, actorUserId, Instant.now(), notes
            ));
            auditService.record(orgId, actorUserId, "PLAYER_CHECKED_IN", "REGISTRATION", registrationId.toString(), null);
        }
        return toDto(reg);
    }

    @Transactional(readOnly = true)
    public RegistrationDto lookupByCode(UUID orgId, UUID tournamentId, String registrationCode) {
        if (registrationCode == null || registrationCode.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "registrationCode is required.");
        }
        String norm = registrationCode.trim().toUpperCase(Locale.ROOT);
        RegistrationEntity reg = regRepo.findByTournamentIdOrderByCreatedAtDesc(tournamentId).stream()
                .filter(r -> orgId.equals(r.getOrganizationId()) && norm.equalsIgnoreCase(r.getRegistrationCode()))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Registration code not found: " + norm));
        return toDto(reg);
    }

    @Transactional
    public RegistrationDto checkInByCode(UUID orgId, UUID tournamentId, String registrationCode, UUID actorUserId, String notes) {
        RegistrationDto found = lookupByCode(orgId, tournamentId, registrationCode);
        return checkIn(orgId, tournamentId, found.id(), actorUserId, notes);
    }

    @Transactional
    public RegistrationDto pairOpenPartners(UUID orgId, UUID tournamentId, UUID regAId, UUID regBId, UUID actorUserId) {
        if (regAId.equals(regBId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot pair a registration with itself.");
        }
        RegistrationEntity regA = findOwned(orgId, tournamentId, regAId);
        RegistrationEntity regB = findOwned(orgId, tournamentId, regBId);
        if (!regA.getCategoryId().equals(regB.getCategoryId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Both registrations must belong to the same category.");
        }
        if (!regA.isPartnerWanted() || !regB.isPartnerWanted()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Both registrations must be in SEEKING_PARTNER mode.");
        }
        var partsA = participantRepo.findByRegistrationId(regA.getId());
        var partsB = participantRepo.findByRegistrationId(regB.getId());
        if (partsA.isEmpty() || partsB.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Participant record missing for partner pairing.");
        }
        UUID playerA = partsA.get(0).getPlayerId();
        UUID playerB = partsB.get(0).getPlayerId();
        var catInfo = jdbcTemplate.queryForMap(
                "SELECT name, discipline, gender FROM tournament_categories WHERE id = ?",
                regA.getCategoryId()
        );
        var pADto = playerService.getPlayer(orgId, playerA);
        var pBDto = playerService.getPlayer(orgId, playerB);
        validateDoublesGenderPairing(
                String.valueOf(catInfo.get("name")),
                String.valueOf(catInfo.get("discipline")),
                String.valueOf(catInfo.get("gender")),
                pADto.gender(),
                pBDto.gender()
        );
        Instant now = Instant.now();

        var team = teamService.createDoublesPair(orgId, tournamentId, regA.getCategoryId(), playerA, playerB, true, actorUserId);
        regA.assignDoublesTeam(team.id(), now);
        regRepo.saveAndFlush(regA);

        deactivateParticipants(regB.getId());
        regB.setPartnerWanted(false, "Paired into " + regA.getRegistrationCode());
        regB.withdraw(now);
        regRepo.saveAndFlush(regB);

        participantRepo.saveAndFlush(new RegistrationParticipantEntity(
                UUID.randomUUID(), regA.getId(), regA.getCategoryId(), playerB, now
        ));
        eligibilityRepo.save(new EligibilityRecordEntity(
                UUID.randomUUID(), regA.getId(), playerB, false, false,
                "APPROVED".equals(regA.getStatus()) ? "APPROVED" : "PENDING"
        ));
        auditService.record(orgId, actorUserId, "DOUBLES_PARTNERS_PAIRED", "REGISTRATION", regA.getId().toString(),
                "{\"mergedFrom\":\"" + regB.getRegistrationCode() + "\"}");
        return toDto(regA);
    }

    @Transactional
    public RegistrationDto updateDoublesTeam(
            UUID orgId,
            UUID tournamentId,
            UUID registrationId,
            UUID actorUserId,
            UpdateDoublesTeamRequest req
    ) {
        RegistrationEntity reg = findOwned(orgId, tournamentId, registrationId);
        if (!"DOUBLES".equalsIgnoreCase(reg.getEntryType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Team edits apply only to doubles registrations.");
        }
        if (req.playerId().equals(req.partnerPlayerId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Player 1 and Player 2 must be different players.");
        }
        Integer publishedDrawCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM draws WHERE category_id = ? AND status = 'PUBLISHED'",
                Integer.class, reg.getCategoryId()
        );
        if (publishedDrawCount != null && publishedDrawCount > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Cannot edit doubles team members after draw publication. Unlock draw first if authorized.");
        }

        var catRow = jdbcTemplate.queryForMap(
                """
                SELECT c.name, c.discipline, c.gender, c.age_group, c.eligibility_rules_json, t.duplicate_rule
                FROM tournament_categories c
                JOIN tournaments t ON t.id = c.tournament_id
                WHERE c.id = ? AND c.tournament_id = ? AND t.organization_id = ?
                """,
                reg.getCategoryId(), tournamentId, orgId
        );
        String ageGroup = String.valueOf(catRow.get("age_group"));
        String discipline = String.valueOf(catRow.get("discipline"));
        String eligibilityRulesJson = catRow.get("eligibility_rules_json") != null ? String.valueOf(catRow.get("eligibility_rules_json")) : null;

        boolean bypassAge = ruleService.isCategoryAgeBypassed(orgId, tournamentId, reg.getCategoryId());
        playerService.verifyPlayerCategoryEligibility(orgId, req.playerId(), ageGroup, discipline, bypassAge);
        playerService.verifyPlayerCategoryEligibility(orgId, req.partnerPlayerId(), ageGroup, discipline, bypassAge);
        var p1 = playerService.getPlayer(orgId, req.playerId());
        var p2 = playerService.getPlayer(orgId, req.partnerPlayerId());
        dynamicFormService.verifyCustomEligibilityRules(p1.gender(), p1.dateOfBirth(), eligibilityRulesJson, bypassAge);
        dynamicFormService.verifyCustomEligibilityRules(p2.gender(), p2.dateOfBirth(), eligibilityRulesJson, bypassAge);
        validateDoublesGenderPairing(String.valueOf(catRow.get("name")), discipline, String.valueOf(catRow.get("gender")), p1.gender(), p2.gender());

        enforceDuplicateExcludingRegistration(reg.getCategoryId(), registrationId, req.playerId(), "Player 1");
        enforceDuplicateExcludingRegistration(reg.getCategoryId(), registrationId, req.partnerPlayerId(), "Partner");
        ruleService.validateCategoryParticipationLimits(orgId, tournamentId, reg.getCategoryId(), req.playerId(), registrationId, "Player 1", false);
        ruleService.validateCategoryParticipationLimits(orgId, tournamentId, reg.getCategoryId(), req.partnerPlayerId(), registrationId, "Partner", false);
        ruleService.deactivateIdentityKeysForRegistration(registrationId);
        ruleService.validateAndLockUniqueIdentity(orgId, tournamentId, reg.getCategoryId(), registrationId, req.playerId(), null, "Player 1", false);
        ruleService.validateAndLockUniqueIdentity(orgId, tournamentId, reg.getCategoryId(), registrationId, req.partnerPlayerId(), null, "Partner", false);

        Instant now = Instant.now();
        if (reg.getTeamId() == null) {
            var createdTeam = teamService.createDoublesPair(
                    orgId, tournamentId, reg.getCategoryId(),
                    req.playerId(), req.partnerPlayerId(), req.teamName(), true, actorUserId
            );
            reg.assignDoublesTeam(createdTeam.id(), now);
        } else {
            teamService.updateDoublesPair(orgId, reg.getTeamId(), req.playerId(), req.partnerPlayerId(), req.teamName(), actorUserId);
            reg.setPartnerWanted(false, null);
        }
        regRepo.saveAndFlush(reg);

        jdbcTemplate.update("DELETE FROM registration_participants WHERE registration_id = ?", registrationId);
        jdbcTemplate.update("DELETE FROM eligibility_records WHERE registration_id = ?", registrationId);
        participantRepo.saveAndFlush(new RegistrationParticipantEntity(UUID.randomUUID(), registrationId, reg.getCategoryId(), req.playerId(), now));
        participantRepo.saveAndFlush(new RegistrationParticipantEntity(UUID.randomUUID(), registrationId, reg.getCategoryId(), req.partnerPlayerId(), now));
        String eligState = "APPROVED".equals(reg.getStatus()) ? "APPROVED" : "PENDING";
        eligibilityRepo.save(new EligibilityRecordEntity(UUID.randomUUID(), registrationId, req.playerId(), false, false, eligState));
        eligibilityRepo.save(new EligibilityRecordEntity(UUID.randomUUID(), registrationId, req.partnerPlayerId(), false, false, eligState));

        auditService.record(orgId, actorUserId, "REGISTRATION_TEAM_EDITED", "REGISTRATION", registrationId.toString(), null);
        return toDto(reg);
    }

    public record PublicSelfEditCommand(
            UUID player1Id,
            UUID partnerPlayerId,
            boolean partnerWanted,
            String partnerNotes,
            List<DynamicRegistrationFormService.CustomValueInput> customValues,
            List<DynamicRegistrationFormService.CustomValueInput> partnerCustomValues
    ) {}

    @Transactional
    public RegistrationDto applyPublicSelfEdit(
            UUID orgId,
            UUID tournamentId,
            UUID registrationId,
            PublicSelfEditCommand cmd
    ) {
        RegistrationEntity reg = findOwned(orgId, tournamentId, registrationId);
        if ("WITHDRAWN".equals(reg.getStatus()) || "REJECTED".equals(reg.getStatus()) || "CANCELLED".equals(reg.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot edit registration in status " + reg.getStatus() + ".");
        }
        var catRow = jdbcTemplate.queryForMap(
                """
                SELECT c.name, c.discipline, c.gender, c.age_group, c.match_format, c.eligibility_rules_json
                FROM tournament_categories c
                WHERE c.id = ? AND c.tournament_id = ?
                """,
                reg.getCategoryId(), tournamentId
        );
        String catName = String.valueOf(catRow.get("name"));
        String discipline = String.valueOf(catRow.get("discipline"));
        String catGender = String.valueOf(catRow.get("gender"));
        String ageGroup = String.valueOf(catRow.get("age_group"));
        String matchFormat = String.valueOf(catRow.get("match_format"));
        String eligibilityRulesJson = catRow.get("eligibility_rules_json") != null ? String.valueOf(catRow.get("eligibility_rules_json")) : null;

        boolean bypassAge = ruleService.isCategoryAgeBypassed(orgId, tournamentId, reg.getCategoryId());
        playerService.verifyPlayerCategoryEligibility(orgId, cmd.player1Id(), ageGroup, discipline, bypassAge);
        var p1 = playerService.getPlayer(orgId, cmd.player1Id());
        dynamicFormService.verifyCustomEligibilityRules(p1.gender(), p1.dateOfBirth(), eligibilityRulesJson, bypassAge);

        Integer publishedDraws = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM draws WHERE category_id = ? AND status = 'PUBLISHED'",
                Integer.class, reg.getCategoryId()
        );
        boolean drawPublished = publishedDraws != null && publishedDraws > 0;

        if (!"DOUBLES".equalsIgnoreCase(matchFormat)) {
            validateSingleGenderCompatibility(catName, discipline, catGender, p1.gender(), p1.fullName());
        } else {
            List<RegistrationParticipantEntity> curParts = participantRepo.findByRegistrationId(registrationId).stream()
                    .filter(RegistrationParticipantEntity::isActiveFlag)
                    .toList();
            UUID existingPartnerId = curParts.stream()
                    .map(RegistrationParticipantEntity::getPlayerId)
                    .filter(pid -> !pid.equals(cmd.player1Id()))
                    .findFirst()
                    .orElse(null);

            if (drawPublished) {
                if (cmd.partnerWanted() != reg.isPartnerWanted()
                        || !Objects.equals(existingPartnerId, cmd.partnerPlayerId())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Draw is already published for " + catName + ". Partner changes require organizer assistance.");
                }
            } else {
                Instant now = Instant.now();
                if (cmd.partnerWanted()) {
                    validateSingleGenderCompatibility(catName, discipline, catGender, p1.gender(), p1.fullName());
                    reg.setPartnerWanted(true, cmd.partnerNotes() != null ? cmd.partnerNotes().trim() : null);
                    if (reg.getTeamId() != null) {
                        reg.assignDoublesTeam(null, now);
                    }
                    regRepo.saveAndFlush(reg);
                    jdbcTemplate.update(
                            "DELETE FROM registration_participants WHERE registration_id = ? AND player_id <> ?",
                            registrationId, cmd.player1Id()
                    );
                    jdbcTemplate.update(
                            "DELETE FROM eligibility_records WHERE registration_id = ? AND player_id <> ?",
                            registrationId, cmd.player1Id()
                    );
                } else {
                    if (cmd.partnerPlayerId() == null) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                                "Doubles registration requires partner details or Need a partner selection.");
                    }
                    if (cmd.player1Id().equals(cmd.partnerPlayerId())) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                                "Player 1 and Partner must be two distinct players.");
                    }
                    playerService.verifyPlayerCategoryEligibility(orgId, cmd.partnerPlayerId(), ageGroup, discipline, bypassAge);
                    var p2 = playerService.getPlayer(orgId, cmd.partnerPlayerId());
                    dynamicFormService.verifyCustomEligibilityRules(p2.gender(), p2.dateOfBirth(), eligibilityRulesJson, bypassAge);
                    validateDoublesGenderPairing(catName, discipline, catGender, p1.gender(), p2.gender());
                    enforceDuplicateExcludingRegistration(reg.getCategoryId(), registrationId, cmd.partnerPlayerId(), "Partner");
                    ruleService.validateCategoryParticipationLimits(
                            orgId, tournamentId, reg.getCategoryId(), cmd.partnerPlayerId(), registrationId, "Partner", true
                    );
                    reg.setPartnerWanted(false, null);
                    if (reg.getTeamId() == null) {
                        var createdTeam = teamService.createDoublesPair(
                                orgId, tournamentId, reg.getCategoryId(),
                                cmd.player1Id(), cmd.partnerPlayerId(), null, true, null
                        );
                        reg.assignDoublesTeam(createdTeam.id(), now);
                    } else {
                        teamService.updateDoublesPair(orgId, reg.getTeamId(), cmd.player1Id(), cmd.partnerPlayerId(), null, null);
                    }
                    regRepo.saveAndFlush(reg);
                    jdbcTemplate.update(
                            "DELETE FROM registration_participants WHERE registration_id = ? AND player_id <> ?",
                            registrationId, cmd.player1Id()
                    );
                    jdbcTemplate.update(
                            "DELETE FROM eligibility_records WHERE registration_id = ? AND player_id <> ?",
                            registrationId, cmd.player1Id()
                    );
                    participantRepo.saveAndFlush(new RegistrationParticipantEntity(
                            UUID.randomUUID(), registrationId, reg.getCategoryId(), cmd.partnerPlayerId(), now
                    ));
                    String eligState = "APPROVED".equals(reg.getStatus()) ? "APPROVED" : "PENDING";
                    eligibilityRepo.save(new EligibilityRecordEntity(
                            UUID.randomUUID(), registrationId, cmd.partnerPlayerId(), false, false, eligState
                    ));
                }
            }
        }

        // Re-validate and replace custom values + unique identity keys cleanly
        jdbcTemplate.update("DELETE FROM registration_custom_values WHERE registration_id = ?", registrationId);
        ruleService.deactivateIdentityKeysForRegistration(registrationId);

        dynamicFormService.validateAndSaveSubmission(
                orgId, tournamentId, reg.getCategoryId(), registrationId, cmd.player1Id(), cmd.customValues()
        );
        syncPlayerCustomMetadata(orgId, cmd.player1Id(), cmd.customValues());
        ruleService.validateAndLockUniqueIdentity(
                orgId, tournamentId, reg.getCategoryId(), registrationId, cmd.player1Id(), cmd.customValues(), "Player", true
        );

        if ("DOUBLES".equalsIgnoreCase(matchFormat) && !cmd.partnerWanted() && cmd.partnerPlayerId() != null) {
            if (cmd.partnerCustomValues() != null && !cmd.partnerCustomValues().isEmpty()) {
                dynamicFormService.validateAndSaveSubmission(
                        orgId, tournamentId, reg.getCategoryId(), registrationId, cmd.partnerPlayerId(), cmd.partnerCustomValues()
                );
                syncPlayerCustomMetadata(orgId, cmd.partnerPlayerId(), cmd.partnerCustomValues());
            }
            ruleService.validateAndLockUniqueIdentity(
                    orgId, tournamentId, reg.getCategoryId(), registrationId, cmd.partnerPlayerId(), cmd.partnerCustomValues(), "Partner player", true
            );
        }

        auditService.record(orgId, null, "PLAYER_SELF_EDIT_UPDATED", "REGISTRATION", registrationId.toString(), null);
        return toDto(reg);
    }

    @Transactional
    public WithdrawalRequestDto submitWithdrawalRequest(UUID orgId, UUID tournamentId, UUID registrationId, String reason) {
        RegistrationEntity reg = findOwned(orgId, tournamentId, registrationId);
        if ("WITHDRAWN".equals(reg.getStatus()) || "REJECTED".equals(reg.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Registration is already " + reg.getStatus() + ".");
        }
        UUID id = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO registration_withdrawal_requests (id, organization_id, tournament_id, registration_id, reason, status, requested_at)
                VALUES (?, ?, ?, ?, ?, 'PENDING', NOW())
                """,
                id, orgId, tournamentId, registrationId, reason != null ? reason.trim() : null
        );
        return listWithdrawalRequests(orgId, tournamentId).stream()
                .filter(w -> w.id().equals(id))
                .findFirst()
                .orElseThrow();
    }

    @Transactional(readOnly = true)
    public List<WithdrawalRequestDto> listWithdrawalRequests(UUID orgId, UUID tournamentId) {
        return jdbcTemplate.query(
                """
                SELECT w.id, w.registration_id, r.registration_code, c.name AS cat_name,
                       COALESCE(tm.display_name, MIN(p.full_name)) AS participant_name,
                       w.reason, w.status, w.requested_at, w.reviewed_at
                FROM registration_withdrawal_requests w
                JOIN registrations r ON r.id = w.registration_id
                JOIN tournament_categories c ON c.id = r.category_id
                LEFT JOIN teams tm ON tm.id = r.team_id
                LEFT JOIN registration_participants rp ON rp.registration_id = r.id
                LEFT JOIN players p ON p.id = rp.player_id
                WHERE w.organization_id = ? AND w.tournament_id = ?
                GROUP BY w.id, w.registration_id, r.registration_code, c.name, tm.display_name, w.reason, w.status, w.requested_at, w.reviewed_at
                ORDER BY w.requested_at DESC
                """,
                (rs, idx) -> new WithdrawalRequestDto(
                        UUID.fromString(rs.getString("id")),
                        UUID.fromString(rs.getString("registration_id")),
                        rs.getString("registration_code"),
                        rs.getString("participant_name"),
                        rs.getString("cat_name"),
                        rs.getString("reason"),
                        rs.getString("status"),
                        rs.getTimestamp("requested_at").toInstant(),
                        rs.getTimestamp("reviewed_at") != null ? rs.getTimestamp("reviewed_at").toInstant() : null
                ),
                orgId, tournamentId
        );
    }

    @Transactional
    public WithdrawalRequestDto reviewWithdrawalRequest(UUID orgId, UUID tournamentId, UUID requestId, boolean approve, UUID actorUserId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT registration_id, status FROM registration_withdrawal_requests WHERE id = ? AND organization_id = ? AND tournament_id = ?",
                requestId, orgId, tournamentId
        );
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Withdrawal request not found.");
        }
        UUID regId = (UUID) rows.get(0).get("registration_id");
        String nextStatus = approve ? "APPROVED" : "DISMISSED";
        jdbcTemplate.update(
                "UPDATE registration_withdrawal_requests SET status = ?, reviewed_at = NOW() WHERE id = ?",
                nextStatus, requestId
        );
        if (approve) {
            withdraw(orgId, tournamentId, regId, actorUserId);
        }
        return listWithdrawalRequests(orgId, tournamentId).stream()
                .filter(w -> w.id().equals(requestId))
                .findFirst()
                .orElseThrow();
    }

    @Transactional
    public void markPaidAndApprove(UUID orgId, UUID registrationId, UUID actorUserId) {
        RegistrationEntity reg = regRepo.findById(registrationId)
                .filter(r -> orgId.equals(r.getOrganizationId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Registration not found."));
        Instant now = Instant.now();
        reg.markPaidAndApprove(actorUserId, now);
        regRepo.saveAndFlush(reg);
        auditService.record(orgId, actorUserId, "REGISTRATION_PAID", "REGISTRATION", registrationId.toString(), null);
    }

    @Transactional
    public void markPaymentRefunded(UUID orgId, UUID registrationId, UUID actorUserId) {
        regRepo.findById(registrationId)
                .filter(r -> orgId.equals(r.getOrganizationId()))
                .ifPresent(reg -> {
                    reg.markRefunded(Instant.now());
                    regRepo.saveAndFlush(reg);
                    auditService.record(orgId, actorUserId, "REGISTRATION_REFUNDED", "REGISTRATION", registrationId.toString(), null);
                });
    }

    private void syncPlayerCustomMetadata(UUID orgId, UUID playerId, List<DynamicRegistrationFormService.CustomValueInput> customValues) {
        if (customValues == null || customValues.isEmpty()) {
            return;
        }
        UUID photoAssetId = null;
        for (var cv : customValues) {
            if (cv.fileAssetId() == null) {
                continue;
            }
            String keyLow = cv.fieldKey() != null ? cv.fieldKey().toLowerCase(Locale.ROOT) : "";
            String valLow = cv.valueText() != null ? cv.valueText().toLowerCase(Locale.ROOT) : "";
            if (keyLow.contains("photo") || keyLow.contains("image") || keyLow.contains("avatar") || keyLow.contains("pic")
                    || valLow.endsWith(".png") || valLow.endsWith(".jpg") || valLow.endsWith(".jpeg") || valLow.endsWith(".webp")) {
                photoAssetId = cv.fileAssetId();
                break;
            }
        }
        playerService.syncCustomAttributesAndPhoto(orgId, playerId, serializeCustomValuesMap(customValues), photoAssetId);
    }

    private String serializeCustomValuesMap(List<DynamicRegistrationFormService.CustomValueInput> customValues) {
        if (customValues == null || customValues.isEmpty()) {
            return null;
        }
        Map<String, String> map = new LinkedHashMap<>();
        for (var cv : customValues) {
            if (cv.fieldKey() != null && cv.valueText() != null && !cv.valueText().isBlank()) {
                map.put(cv.fieldKey().trim().toLowerCase(Locale.ROOT), cv.valueText().trim());
            }
        }
        if (map.isEmpty()) return null;
        try {
            return objectMapper.writeValueAsString(map);
        } catch (Exception ignored) {
            return null;
        }
    }

    private void deactivateParticipants(UUID registrationId) {
        ruleService.deactivateIdentityKeysForRegistration(registrationId);
        for (RegistrationParticipantEntity p : participantRepo.findByRegistrationId(registrationId)) {
            p.deactivate();
            participantRepo.saveAndFlush(p);
        }
    }

    private void promoteNextWaitlisted(UUID categoryId, Instant now, UUID actorUserId) {
        waitlistRepo.findFirstByCategoryIdAndPromotedAtIsNullOrderByPositionSeqAsc(categoryId).ifPresent(entry -> {
            regRepo.findById(entry.getRegistrationId()).ifPresent(waitReg -> {
                boolean isFree = "NOT_REQUIRED".equals(waitReg.getPaymentStatus());
                waitReg.promoteFromWaitlist(
                        isFree ? "APPROVED" : "RESERVED",
                        isFree ? null : now.plus(15, ChronoUnit.MINUTES),
                        now
                );
                regRepo.saveAndFlush(waitReg);
                entry.markPromoted(now);
                waitlistRepo.saveAndFlush(entry);
                auditService.record(waitReg.getOrganizationId(), actorUserId, "WAITLIST_PROMOTED",
                        "REGISTRATION", waitReg.getId().toString(), null);
            });
        });
    }

    private RegistrationEntity findOwned(UUID orgId, UUID tournamentId, UUID regId) {
        return regRepo.findByIdAndOrganizationIdAndTournamentId(regId, orgId, tournamentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Registration not found."));
    }

    private void assertNoDuplicateDoublesPartner(UUID categoryId, UUID playerId, String email, String phone) {
        String normEmail = email != null ? email.trim().toLowerCase(Locale.ROOT) : "";
        String normPhone = phone != null ? phone.replaceAll("[^0-9]", "") : "";
        Integer matches = jdbcTemplate.queryForObject("""
                SELECT COUNT(*)
                FROM registration_participants rp
                JOIN registrations r ON r.id = rp.registration_id
                JOIN players p ON p.id = rp.player_id
                WHERE rp.category_id = ?
                  AND rp.active_flag = TRUE
                  AND r.entry_type = 'DOUBLES'
                  AND r.status NOT IN ('REJECTED', 'WITHDRAWN', 'CANCELLED')
                  AND (
                        rp.player_id = ?
                        OR (? <> '' AND LOWER(TRIM(COALESCE(p.email, ''))) = ?)
                        OR (? <> '' AND REGEXP_REPLACE(COALESCE(p.phone, ''), '[^0-9]', '', 'g') = ?)
                  )
                """, Integer.class, categoryId, playerId, normEmail, normEmail, normPhone, normPhone);
        if (matches != null && matches > 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Your details are already included in a Doubles registration with another player. Please contact the tournament organizer if you believe this is incorrect."
            );
        }
    }

    private void enforceDuplicateRule(UUID orgId, UUID tournamentId, UUID categoryId, UUID playerId, String duplicateRule, String subjectLabel) {
        String rule = duplicateRule == null ? "PLAYER_CATEGORY" : duplicateRule.trim().toUpperCase(Locale.ROOT);
        if ("ALLOW_MULTIPLE".equals(rule)) {
            return;
        }
        if ("EMAIL_TOURNAMENT".equals(rule)) {
            var player = playerService.getPlayer(orgId, playerId);
            Integer count = jdbcTemplate.queryForObject(
                    """
                    SELECT COUNT(*) FROM registration_participants rp
                    JOIN registrations r ON r.id = rp.registration_id
                    JOIN players p ON p.id = rp.player_id
                    WHERE r.tournament_id = ?
                      AND rp.active_flag = TRUE
                      AND (rp.player_id = ? OR (? IS NOT NULL AND TRIM(?) <> '' AND LOWER(TRIM(p.email)) = LOWER(TRIM(?))))
                    """,
                    Integer.class,
                    tournamentId, playerId, player.email(), player.email(), player.email()
            );
            if (count != null && count > 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, subjectLabel + " already has an active registration in this tournament.");
            }
            return;
        }
        if (participantRepo.existsByCategoryIdAndPlayerIdAndActiveFlagTrue(categoryId, playerId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, subjectLabel + " already has an active registration in this category.");
        }
        if ("EMAIL_CATEGORY".equals(rule)) {
            var player = playerService.getPlayer(orgId, playerId);
            if (player.email() != null && !player.email().isBlank()) {
                Integer emailCount = jdbcTemplate.queryForObject(
                        """
                        SELECT COUNT(*) FROM registration_participants rp
                        JOIN players p ON p.id = rp.player_id
                        WHERE rp.category_id = ?
                          AND rp.active_flag = TRUE
                          AND LOWER(TRIM(p.email)) = LOWER(TRIM(?))
                        """,
                        Integer.class,
                        categoryId, player.email()
                );
                if (emailCount != null && emailCount > 0) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, subjectLabel + " email already registered in this category.");
                }
            }
        }
    }

    private boolean matchesSearch(RegistrationDto dto, String qLower) {
        if (contains(dto.registrationCode(), qLower)
                || contains(dto.displayParticipant(), qLower)
                || contains(dto.playerEmail(), qLower)
                || contains(dto.playerPhone(), qLower)
                || contains(dto.categoryName(), qLower)
                || contains(dto.status(), qLower)) {
            return true;
        }
        if (dto.customValues() != null) {
            for (var v : dto.customValues()) {
                if (contains(v.valueText(), qLower) || contains(v.fieldLabel(), qLower)) {
                    return true;
                }
            }
        }
        return false;
    }

    private boolean contains(String haystack, String needle) {
        return haystack != null && haystack.toLowerCase(Locale.ROOT).contains(needle);
    }

    private RegistrationDto toDto(RegistrationEntity r) {
        List<DynamicRegistrationFormService.SubmittedCustomValueDto> customValues =
                dynamicFormService.loadValuesByRegistrationIds(r.getOrganizationId(), r.getTournamentId())
                        .getOrDefault(r.getId(), List.of());
        return toDto(r, customValues);
    }

    private void enforceDuplicateExcludingRegistration(UUID categoryId, UUID currentRegistrationId, UUID playerId, String label) {
        Integer count = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*) FROM registration_participants
                WHERE category_id = ? AND player_id = ? AND active_flag = TRUE AND registration_id <> ?
                """,
                Integer.class, categoryId, playerId, currentRegistrationId
        );
        if (count != null && count > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, label + " already has an active registration in this category.");
        }
    }

    private void validateSingleGenderCompatibility(String catName, String discipline, String catGender, String playerGender, String playerName) {
        String cg = catGender != null ? catGender.trim().toUpperCase(Locale.ROOT) : "OPEN";
        String pg = playerGender != null ? playerGender.trim().toUpperCase(Locale.ROOT) : "";
        if ("MALE".equals(cg) && !"MALE".equals(pg)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    catName + " is restricted to Male players (" + playerName + " is " + pg + ").");
        }
        if ("FEMALE".equals(cg) && !"FEMALE".equals(pg)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    catName + " is restricted to Female players (" + playerName + " is " + pg + ").");
        }
    }

    private void validateDoublesGenderPairing(String catName, String discipline, String catGender, String gender1, String gender2) {
        String disc = discipline != null ? discipline.trim().toUpperCase(Locale.ROOT) : "";
        String cg = catGender != null ? catGender.trim().toUpperCase(Locale.ROOT) : "OPEN";
        String nameLow = catName != null ? catName.toLowerCase(Locale.ROOT) : "";
        String g1 = gender1 != null ? gender1.trim().toUpperCase(Locale.ROOT) : "";
        String g2 = gender2 != null ? gender2.trim().toUpperCase(Locale.ROOT) : "";

        boolean isMixed = "XD".equals(disc) || "WRXD".equals(disc) || "WR_XD".equals(disc) || "MIXED_DOUBLES".equals(disc)
                || ("MIXED".equals(cg) && (nameLow.contains("mixed") || disc.contains("MIX") || disc.contains("XD")))
                || nameLow.contains("mixed doubles");
        if (isMixed) {
            boolean validMixed = ("MALE".equals(g1) && "FEMALE".equals(g2)) || ("FEMALE".equals(g1) && "MALE".equals(g2));
            if (!validMixed) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Mixed Doubles requires one Male player and one Female player (received " + g1 + " + " + g2 + ").");
            }
            return;
        }
        if ("MALE".equals(cg) && (!"MALE".equals(g1) || !"MALE".equals(g2))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    catName + " requires two Male players (received " + g1 + " + " + g2 + ").");
        }
        if ("FEMALE".equals(cg) && (!"FEMALE".equals(g1) || !"FEMALE".equals(g2))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    catName + " requires two Female players (received " + g1 + " + " + g2 + ").");
        }
    }

    private RegistrationDto toDto(RegistrationEntity r, List<DynamicRegistrationFormService.SubmittedCustomValueDto> customValues) {
        var catInfo = jdbcTemplate.queryForMap(
                "SELECT name, discipline, entry_fee_minor, currency FROM tournament_categories WHERE id = ?",
                r.getCategoryId()
        );
        var parts = participantRepo.findByRegistrationId(r.getId()).stream()
                .filter(RegistrationParticipantEntity::isActiveFlag)
                .toList();
        if (parts.isEmpty()) {
            parts = participantRepo.findByRegistrationId(r.getId());
        }
        var primaryPlayer = parts.isEmpty() ? null : playerService.getPlayer(r.getOrganizationId(), parts.get(0).getPlayerId());
        var secondPlayer = parts.size() > 1 ? playerService.getPlayer(r.getOrganizationId(), parts.get(1).getPlayerId()) : null;

        String displayName;
        String teamName = null;
        String partnershipStatus = null;
        if (r.getTeamId() != null) {
            var team = teamService.getSummary(r.getOrganizationId(), r.getTeamId());
            displayName = team.displayName();
            teamName = team.customTeamName();
            partnershipStatus = team.partnershipStatus();
        } else {
            displayName = primaryPlayer == null ? r.getRegistrationCode() : primaryPlayer.fullName();
            if ("DOUBLES".equals(r.getEntryType()) && r.isPartnerWanted()) {
                partnershipStatus = "SEEKING_PARTNER";
            }
        }
        Long waitlistPos = waitlistRepo.findByRegistrationId(r.getId())
                .map(WaitlistEntryEntity::getPositionSeq)
                .orElse(null);

        return new RegistrationDto(
                r.getId(), r.getOrganizationId(), r.getTournamentId(), r.getCategoryId(),
                String.valueOf(catInfo.get("name")),
                String.valueOf(catInfo.get("discipline")),
                r.getRegistrationCode(),
                r.getEntryType(),
                displayName,
                teamName,
                primaryPlayer != null ? primaryPlayer.id() : null,
                secondPlayer != null ? secondPlayer.id() : null,
                primaryPlayer != null ? primaryPlayer.fullName() : null,
                secondPlayer != null ? secondPlayer.fullName() : null,
                primaryPlayer != null ? primaryPlayer.email() : null,
                primaryPlayer != null ? primaryPlayer.phone() : null,
                r.getTeamId(),
                partnershipStatus,
                r.getStatus(),
                r.getPaymentStatus(),
                ((Number) catInfo.get("entry_fee_minor")).longValue(),
                String.valueOf(catInfo.get("currency")),
                checkInRepo.existsByRegistrationId(r.getId()),
                waitlistPos,
                r.getReservationExpiresAt(),
                r.getCreatedAt(),
                customValues,
                r.isPartnerWanted(),
                r.getPartnerNotes()
        );
    }

    private static final java.util.Set<String> OCCUPIED_STATUSES = java.util.Set.of("APPROVED", "RESERVED", "PENDING");
}
