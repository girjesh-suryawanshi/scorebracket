package com.tournamentos.tournaments;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tournamentos.audit.AuditService;
import com.tournamentos.categories.CategoryService;
import com.tournamentos.entitlements.EntitlementService;
import com.tournamentos.organizations.OrganizationAssetService;
import com.tournamentos.organizations.OrganizationService;
import com.tournamentos.shared.PublicLinkSupport;
import com.tournamentos.sports.SportService;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class TournamentService {

    private static final ObjectMapper CLUB_MAPPER = new ObjectMapper();
    private static final long MAX_BANNER_BYTES = 5L * 1024L * 1024L;
    private static final Map<String, Set<String>> ALLOWED_TRANSITIONS = Map.of(
            "DRAFT", Set.of("PUBLISHED", "CANCELLED"),
            "PUBLISHED", Set.of("REGISTRATION_OPEN", "CANCELLED"),
            "REGISTRATION_OPEN", Set.of("REGISTRATION_CLOSED", "CANCELLED"),
            "REGISTRATION_CLOSED", Set.of("REGISTRATION_OPEN", "CHECK_IN_OPEN", "IN_PROGRESS", "CANCELLED"),
            "CHECK_IN_OPEN", Set.of("REGISTRATION_OPEN", "IN_PROGRESS", "CANCELLED"),
            "IN_PROGRESS", Set.of("COMPLETED", "CANCELLED"),
            "COMPLETED", Set.of("ARCHIVED"),
            "CANCELLED", Set.of("ARCHIVED"),
            "ARCHIVED", Set.of()
    );
    private static final Set<String> VALID_STAFF_ROLES = Set.of(
            "TOURNAMENT_DIRECTOR", "REGISTRATION_MANAGER", "FINANCE_MANAGER", "UMPIRE", "COURT_MANAGER"
    );

    private final TournamentRepository tournamentRepo;
    private final TournamentStaffRepository staffRepo;
    private final TournamentStatusHistoryRepository historyRepo;
    private final SportService sportService;
    private final OrganizationService organizationService;
    private final OrganizationAssetService assetService;
    private final EntitlementService entitlementService;
    private final CategoryService categoryService;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;
    private final PublicLinkSupport publicLinkSupport;

    TournamentService(
            TournamentRepository tournamentRepo,
            TournamentStaffRepository staffRepo,
            TournamentStatusHistoryRepository historyRepo,
            SportService sportService,
            OrganizationService organizationService,
            OrganizationAssetService assetService,
            EntitlementService entitlementService,
            CategoryService categoryService,
            AuditService auditService,
            JdbcTemplate jdbcTemplate,
            PublicLinkSupport publicLinkSupport
    ) {
        this.tournamentRepo = tournamentRepo;
        this.staffRepo = staffRepo;
        this.historyRepo = historyRepo;
        this.sportService = sportService;
        this.organizationService = organizationService;
        this.assetService = assetService;
        this.entitlementService = entitlementService;
        this.categoryService = categoryService;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
        this.publicLinkSupport = publicLinkSupport;
    }

    public record StaffMemberDto(UUID id, UUID userId, String fullName, String email, String staffRole, Instant createdAt) {}

    public record StatusHistoryDto(UUID id, String fromStatus, String toStatus, String reason, Instant changedAt) {}

    public record ReadinessDto(boolean publishReady, List<String> missingItems) {}

    public record TournamentSummaryDto(
            UUID id,
            UUID organizationId,
            String name,
            String slug,
            String level,
            String tournamentType,
            String venueName,
            String city,
            LocalDate startDate,
            LocalDate endDate,
            String status,
            int currentWizardStep,
            int categoryCount,
            boolean publicTournament,
            boolean checkInEnabled,
            UUID bannerAssetId
    ) {}

    public record TournamentDetailDto(
            UUID id,
            UUID organizationId,
            UUID sportId,
            UUID ruleSetId,
            String name,
            String slug,
            String description,
            String level,
            String tournamentType,
            String tagsJson,
            String customFieldsJson,
            String duplicateRule,
            String defaultDrawFormat,
            String defaultSeparationMode,
            String separationConfigJson,
            String registrationFormTemplate,
            String wizardPreferencesJson,
            String venueName,
            String city,
            String country,
            String timezone,
            LocalDate startDate,
            LocalDate endDate,
            Instant registrationOpensAt,
            Instant registrationClosesAt,
            Integer maxPlayers,
            boolean allowWaitlist,
            boolean publicTournament,
            boolean checkInEnabled,
            UUID bannerAssetId,
            UUID logoAssetId,
            int currentWizardStep,
            String status,
            Instant publishedAt,
            List<CategoryService.CategoryDto> categories,
            List<StaffMemberDto> staff,
            List<StatusHistoryDto> statusHistory,
            ReadinessDto readiness,
            List<String> clubOptions,
            boolean playerSelfEditEnabled,
            Instant playerEditDeadline
    ) {}

    public record CreateTournamentRequest(
            @NotBlank @Size(max = 180) String name,
            @Size(max = 180) String slug,
            String description,
            String level,
            String tournamentType,
            String tagsJson,
            String customFieldsJson,
            String duplicateRule,
            String defaultDrawFormat,
            String defaultSeparationMode,
            String separationConfigJson,
            String registrationFormTemplate,
            String wizardPreferencesJson,
            String venueName,
            String city,
            String country,
            String timezone,
            LocalDate startDate,
            LocalDate endDate,
            Instant registrationOpensAt,
            Instant registrationClosesAt,
            Integer maxPlayers,
            Boolean allowWaitlist,
            Boolean publicTournament,
            Boolean checkInEnabled,
            UUID ruleSetId,
            Integer currentWizardStep,
            List<String> clubOptions,
            Boolean playerSelfEditEnabled,
            Instant playerEditDeadline
    ) {}

    public record UpdateTournamentRequest(
            @Size(max = 180) String name,
            @Size(max = 180) String slug,
            String description,
            String level,
            String tournamentType,
            String tagsJson,
            String customFieldsJson,
            String duplicateRule,
            String defaultDrawFormat,
            String defaultSeparationMode,
            String separationConfigJson,
            String registrationFormTemplate,
            String wizardPreferencesJson,
            String venueName,
            String city,
            String country,
            String timezone,
            LocalDate startDate,
            LocalDate endDate,
            Instant registrationOpensAt,
            Instant registrationClosesAt,
            Integer maxPlayers,
            Boolean allowWaitlist,
            Boolean publicTournament,
            Boolean checkInEnabled,
            UUID ruleSetId,
            Integer currentWizardStep,
            List<String> clubOptions,
            Boolean playerSelfEditEnabled,
            Instant playerEditDeadline
    ) {}

    public record TransitionRequest(@NotBlank String targetStatus, String reason) {}

    public record AssignStaffRequest(UUID userId, @NotBlank String staffRole) {}

    public record DeleteTournamentResponse(UUID tournamentId, String mode, String message) {}

    @Transactional(readOnly = true)
    public List<TournamentSummaryDto> listForOrganization(UUID orgId, String statusFilter, String search) {
        String normStatus = statusFilter != null ? statusFilter.trim().toUpperCase(Locale.ROOT) : "";
        String q = search != null ? search.trim().toLowerCase(Locale.ROOT) : "";
        return tournamentRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId).stream()
                .filter(t -> t.getDeletedAt() == null && !"ARCHIVED".equals(t.getStatus()))
                .filter(t -> normStatus.isEmpty() || "ALL".equals(normStatus) || normStatus.equals(t.getStatus()))
                .filter(t -> q.isEmpty() || t.getName().toLowerCase(Locale.ROOT).contains(q)
                        || (t.getCity() != null && t.getCity().toLowerCase(Locale.ROOT).contains(q)))
                .map(t -> new TournamentSummaryDto(
                        t.getId(), t.getOrganizationId(), t.getName(), t.getSlug(),
                        t.getLevel(), t.getTournamentType(), t.getVenueName(), t.getCity(),
                        t.getStartDate(), t.getEndDate(), t.getStatus(), t.getCurrentWizardStep(),
                        categoryService.listSummaryForTournament(t.getId()).size(),
                        t.isPublicTournament(), t.isCheckInEnabled(), t.getBannerAssetId()
                ))
                .toList();
    }

    @Transactional
    public TournamentDetailDto create(UUID orgId, UUID actorUserId, CreateTournamentRequest req) {
        entitlementService.checkAndConsumeIfSubscribed(orgId, "active_tournaments", 1);
        var org = organizationService.getOrganization(orgId);
        var sport = sportService.findByCode("BADMINTON")
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Badminton sport missing."));
        UUID ruleSetId = req.ruleSetId() != null
                ? req.ruleSetId()
                : sportService.findDefaultBadmintonRuleSet().map(r -> r.id()).orElse(null);

        String slug = resolveUniqueSlug(req.slug() != null && !req.slug().isBlank() ? req.slug() : req.name(), null);
        if (req.startDate() != null && req.endDate() != null && req.endDate().isBefore(req.startDate())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "endDate must be on or after startDate.");
        }

        Instant now = Instant.now();
        TournamentEntity rawEntity = new TournamentEntity(
                UUID.randomUUID(),
                orgId,
                sport.id(),
                ruleSetId,
                req.name().trim(),
                slug,
                req.description(),
                req.level() != null && !req.level().isBlank() ? req.level().trim().toUpperCase(Locale.ROOT) : "CLUB",
                req.tournamentType() != null && !req.tournamentType().isBlank() ? req.tournamentType().trim().toUpperCase(Locale.ROOT) : "OPEN",
                req.tagsJson(),
                req.venueName(),
                req.city(),
                req.country() != null && !req.country().isBlank() ? req.country().trim() : org.country(),
                req.timezone() != null && !req.timezone().isBlank() ? req.timezone().trim() : org.timezone(),
                req.startDate(),
                req.endDate(),
                req.registrationOpensAt(),
                req.registrationClosesAt(),
                req.maxPlayers(),
                req.allowWaitlist() == null || req.allowWaitlist(),
                req.publicTournament() == null || req.publicTournament(),
                req.currentWizardStep() != null && req.currentWizardStep() >= 1 && req.currentWizardStep() <= 8
                        ? req.currentWizardStep()
                        : 1,
                actorUserId,
                now
        );
        rawEntity.setCustomFieldsJson(req.customFieldsJson());
        if (req.duplicateRule() != null && !req.duplicateRule().isBlank()) {
            rawEntity.setDuplicateRule(req.duplicateRule().trim().toUpperCase(Locale.ROOT));
        }
        if (req.defaultDrawFormat() != null && !req.defaultDrawFormat().isBlank()) {
            rawEntity.setDefaultDrawFormat(req.defaultDrawFormat().trim().toUpperCase(Locale.ROOT));
        }
        if (req.defaultSeparationMode() != null && !req.defaultSeparationMode().isBlank()) {
            rawEntity.setDefaultSeparationMode(req.defaultSeparationMode().trim().toUpperCase(Locale.ROOT));
        }
        if (req.separationConfigJson() != null) {
            rawEntity.setSeparationConfigJson(req.separationConfigJson());
        }
        if (req.checkInEnabled() != null) {
            rawEntity.setCheckInEnabled(req.checkInEnabled());
        }
        if (req.registrationFormTemplate() != null) {
            rawEntity.setRegistrationFormTemplate(req.registrationFormTemplate());
        }
        if (req.wizardPreferencesJson() != null) {
            rawEntity.setWizardPreferencesJson(req.wizardPreferencesJson());
        }
        if (req.clubOptions() != null) {
            rawEntity.setClubOptionsJson(serializeClubOptions(req.clubOptions()));
        }
        if (req.playerSelfEditEnabled() != null) {
            rawEntity.setPlayerSelfEditEnabled(req.playerSelfEditEnabled());
        }
        if (req.playerEditDeadline() != null) {
            rawEntity.setPlayerEditDeadline(req.playerEditDeadline());
        }
        TournamentEntity entity = tournamentRepo.save(rawEntity);

        historyRepo.save(new TournamentStatusHistoryEntity(
                UUID.randomUUID(), entity.getId(), null, "DRAFT", actorUserId, "Initial draft created", now
        ));
        auditService.record(orgId, actorUserId, "TOURNAMENT_CREATED", "TOURNAMENT", entity.getId().toString(), null);
        return toDetailDto(entity);
    }

    @Transactional(readOnly = true)
    public TournamentDetailDto getDetail(UUID orgId, UUID tournamentId) {
        return toDetailDto(findOwned(orgId, tournamentId));
    }

    @Transactional
    public TournamentDetailDto update(UUID orgId, UUID tournamentId, UUID actorUserId, UpdateTournamentRequest req) {
        TournamentEntity entity = findOwned(orgId, tournamentId);
        if (req.name() != null && !req.name().isBlank()) {
            entity.setName(req.name().trim());
        }
        if (req.slug() != null && !req.slug().isBlank()) {
            String desired = normalizeSlug(req.slug());
            if (tournamentRepo.existsBySlugIgnoreCaseAndIdNot(desired, entity.getId())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Public tournament slug already exists: " + desired);
            }
            entity.setSlug(desired);
        }
        if (req.description() != null) entity.setDescription(req.description());
        if (req.level() != null && !req.level().isBlank()) entity.setLevel(req.level().trim().toUpperCase(Locale.ROOT));
        if (req.tournamentType() != null && !req.tournamentType().isBlank()) entity.setTournamentType(req.tournamentType().trim().toUpperCase(Locale.ROOT));
        if (req.tagsJson() != null) entity.setTagsJson(req.tagsJson());
        if (req.customFieldsJson() != null) entity.setCustomFieldsJson(req.customFieldsJson());
        if (req.duplicateRule() != null && !req.duplicateRule().isBlank()) {
            entity.setDuplicateRule(req.duplicateRule().trim().toUpperCase(Locale.ROOT));
        }
        if (req.defaultDrawFormat() != null && !req.defaultDrawFormat().isBlank()) {
            entity.setDefaultDrawFormat(req.defaultDrawFormat().trim().toUpperCase(Locale.ROOT));
        }
        if (req.defaultSeparationMode() != null && !req.defaultSeparationMode().isBlank()) {
            entity.setDefaultSeparationMode(req.defaultSeparationMode().trim().toUpperCase(Locale.ROOT));
        }
        if (req.separationConfigJson() != null) {
            entity.setSeparationConfigJson(req.separationConfigJson());
        }
        if (req.registrationFormTemplate() != null) {
            entity.setRegistrationFormTemplate(req.registrationFormTemplate());
        }
        if (req.wizardPreferencesJson() != null) {
            entity.setWizardPreferencesJson(req.wizardPreferencesJson());
        }
        if (req.venueName() != null) entity.setVenueName(req.venueName());
        if (req.city() != null) entity.setCity(req.city());
        if (req.country() != null && !req.country().isBlank()) entity.setCountry(req.country().trim());
        if (req.timezone() != null && !req.timezone().isBlank()) entity.setTimezone(req.timezone().trim());
        if (req.startDate() != null) entity.setStartDate(req.startDate());
        if (req.endDate() != null) entity.setEndDate(req.endDate());
        if (entity.getStartDate() != null && entity.getEndDate() != null && entity.getEndDate().isBefore(entity.getStartDate())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "endDate must be on or after startDate.");
        }
        if (req.registrationOpensAt() != null) entity.setRegistrationOpensAt(req.registrationOpensAt());
        if (req.registrationClosesAt() != null) entity.setRegistrationClosesAt(req.registrationClosesAt());
        if (req.maxPlayers() != null) entity.setMaxPlayers(req.maxPlayers());
        if (req.allowWaitlist() != null) entity.setAllowWaitlist(req.allowWaitlist());
        if (req.publicTournament() != null) entity.setPublicTournament(req.publicTournament());
        if (req.checkInEnabled() != null) entity.setCheckInEnabled(req.checkInEnabled());
        if (req.playerSelfEditEnabled() != null) entity.setPlayerSelfEditEnabled(req.playerSelfEditEnabled());
        if (req.playerEditDeadline() != null) entity.setPlayerEditDeadline(req.playerEditDeadline());
        if (req.clubOptions() != null) entity.setClubOptionsJson(serializeClubOptions(req.clubOptions()));
        UUID previousRuleSetId = entity.getRuleSetId();
        boolean ruleSetProvided = req.ruleSetId() != null;
        if (ruleSetProvided) entity.setRuleSetId(req.ruleSetId());
        if (req.currentWizardStep() != null && req.currentWizardStep() >= 1 && req.currentWizardStep() <= 8) {
            entity.setCurrentWizardStep(req.currentWizardStep());
        }
        entity.setUpdatedAt(Instant.now());
        TournamentEntity saved = tournamentRepo.save(entity);
        if (ruleSetProvided) {
            categoryService.syncTournamentRuleSet(tournamentId, previousRuleSetId, req.ruleSetId());
        }
        auditService.record(orgId, actorUserId, "TOURNAMENT_UPDATED", "TOURNAMENT", tournamentId.toString(), null);
        return toDetailDto(saved);
    }

    @Transactional
    public TournamentDetailDto transition(UUID orgId, UUID tournamentId, UUID actorUserId, TransitionRequest req) {
        TournamentEntity entity = findOwned(orgId, tournamentId);
        String target = req.targetStatus().trim().toUpperCase(Locale.ROOT);
        Set<String> allowed = ALLOWED_TRANSITIONS.getOrDefault(entity.getStatus(), Set.of());
        if (!allowed.contains(target)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Invalid lifecycle transition from " + entity.getStatus() + " to " + target);
        }
        if ("DRAFT".equals(entity.getStatus()) && "PUBLISHED".equals(target)) {
            ReadinessDto readiness = computeReadiness(entity);
            if (!readiness.publishReady()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Tournament incomplete for publish: " + String.join(", ", readiness.missingItems()));
            }
        }
        Instant now = Instant.now();
        String from = entity.getStatus();
        entity.transitionStatus(target, now);
        tournamentRepo.save(entity);
        String reason = (req.reason() != null && !req.reason().isBlank())
                ? req.reason().trim()
                : ("REGISTRATION_OPEN".equals(target) && ("REGISTRATION_CLOSED".equals(from) || "CHECK_IN_OPEN".equals(from))
                        ? "Reopened player registration"
                        : null);
        historyRepo.save(new TournamentStatusHistoryEntity(
                UUID.randomUUID(), tournamentId, from, target, actorUserId, reason, now
        ));
        String auditAction = "REGISTRATION_OPEN".equals(target) && ("REGISTRATION_CLOSED".equals(from) || "CHECK_IN_OPEN".equals(from))
                ? "TOURNAMENT_REGISTRATION_REOPENED"
                : "TOURNAMENT_STATUS_" + target;
        if ("REGISTRATION_OPEN".equals(target)) {
            publicLinkSupport.ensureActiveLink(orgId, tournamentId, PublicLinkSupport.TYPE_REGISTRATION, actorUserId);
        }
        auditService.record(orgId, actorUserId, auditAction, "TOURNAMENT", tournamentId.toString(), null);
        return toDetailDto(entity);
    }

    /**
     * Duplicates tournament structure, rule preset, and categories ONLY.
     * Explicitly excludes players, registrations, payments, draws, matches, and staff.
     */
    @Transactional
    public TournamentDetailDto duplicate(UUID orgId, UUID sourceTournamentId, UUID actorUserId) {
        entitlementService.checkAndConsumeIfSubscribed(orgId, "active_tournaments", 1);
        TournamentEntity src = findOwned(orgId, sourceTournamentId);
        Instant now = Instant.now();
        String newSlug = resolveUniqueSlug(src.getSlug() + "-copy", null);

        TournamentEntity copy = tournamentRepo.save(new TournamentEntity(
                UUID.randomUUID(),
                orgId,
                src.getSportId(),
                src.getRuleSetId(),
                src.getName() + " (Copy)",
                newSlug,
                src.getDescription(),
                src.getLevel(),
                src.getTournamentType(),
                src.getTagsJson(),
                src.getVenueName(),
                src.getCity(),
                src.getCountry(),
                src.getTimezone(),
                null,
                null,
                null,
                null,
                src.getMaxPlayers(),
                src.isAllowWaitlist(),
                src.isPublicTournament(),
                1,
                actorUserId,
                now
        ));

        copy.setCustomFieldsJson(src.getCustomFieldsJson());
        copy.setDuplicateRule(src.getDuplicateRule());
        copy.setDefaultDrawFormat(src.getDefaultDrawFormat());
        copy.setDefaultSeparationMode(src.getDefaultSeparationMode());
        copy.setSeparationConfigJson(src.getSeparationConfigJson());
        copy.setCheckInEnabled(src.isCheckInEnabled());
        copy.setRegistrationFormTemplate(src.getRegistrationFormTemplate());
        copy.setWizardPreferencesJson(src.getWizardPreferencesJson());
        copy.setClubOptionsJson(src.getClubOptionsJson());
        tournamentRepo.save(copy);

        categoryService.duplicateCategoriesForTournament(src.getId(), copy.getId());
        jdbcTemplate.update(
                """
                INSERT INTO registration_form_fields (
                    id, organization_id, tournament_id, category_id, field_key, label, field_type,
                    placeholder, help_text, is_required, options_json, validation_json, sort_order, is_active, created_at, updated_at
                )
                SELECT gen_random_uuid(), ?, ?, target_cat.id, f.field_key, f.label, f.field_type,
                       f.placeholder, f.help_text, f.is_required, f.options_json, f.validation_json, f.sort_order, f.is_active, NOW(), NOW()
                FROM registration_form_fields f
                LEFT JOIN tournament_categories src_cat ON src_cat.id = f.category_id
                LEFT JOIN tournament_categories target_cat ON target_cat.tournament_id = ? AND target_cat.code = src_cat.code
                WHERE f.tournament_id = ?
                  AND (f.category_id IS NULL OR target_cat.id IS NOT NULL)
                """,
                orgId, copy.getId(), copy.getId(), src.getId()
        );
        historyRepo.save(new TournamentStatusHistoryEntity(
                UUID.randomUUID(), copy.getId(), null, "DRAFT", actorUserId,
                "Duplicated from tournament " + src.getId(), now
        ));
        auditService.record(orgId, actorUserId, "TOURNAMENT_DUPLICATED", "TOURNAMENT", copy.getId().toString(), null);
        return toDetailDto(copy);
    }

    @Transactional
    public TournamentDetailDto uploadBanner(UUID orgId, UUID tournamentId, UUID actorUserId, String filename, String mimeType, byte[] bytes) {
        TournamentEntity entity = findOwned(orgId, tournamentId);
        var stored = assetService.storeValidatedImage(orgId, "TOURNAMENT_BANNER", tournamentId, filename, mimeType, bytes, MAX_BANNER_BYTES);
        entity.setBannerAssetId(stored.assetId());
        entity.setUpdatedAt(Instant.now());
        tournamentRepo.save(entity);
        auditService.record(orgId, actorUserId, "TOURNAMENT_BANNER_UPDATED", "TOURNAMENT", tournamentId.toString(), null);
        return toDetailDto(entity);
    }

    @Transactional(readOnly = true)
    public OrganizationAssetService.LoadedAsset loadBanner(UUID orgId, UUID tournamentId) {
        TournamentEntity entity = findOwned(orgId, tournamentId);
        if (entity.getBannerAssetId() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament banner not uploaded.");
        }
        return assetService.loadAsset(orgId, entity.getBannerAssetId());
    }

    @Transactional(readOnly = true)
    public List<StaffMemberDto> listStaff(UUID orgId, UUID tournamentId) {
        findOwned(orgId, tournamentId);
        return jdbcTemplate.query(
                """
                SELECT s.id, s.user_id, u.full_name, u.email, s.staff_role, s.created_at
                FROM tournament_staff s
                JOIN users u ON u.id = s.user_id
                WHERE s.tournament_id = ?
                ORDER BY s.created_at ASC
                """,
                (rs, rowNum) -> new StaffMemberDto(
                        UUID.fromString(rs.getString("id")),
                        UUID.fromString(rs.getString("user_id")),
                        rs.getString("full_name"),
                        rs.getString("email"),
                        rs.getString("staff_role"),
                        rs.getTimestamp("created_at").toInstant()
                ),
                tournamentId
        );
    }

    @Transactional
    public List<StaffMemberDto> assignStaff(UUID orgId, UUID tournamentId, UUID actorUserId, AssignStaffRequest req) {
        findOwned(orgId, tournamentId);
        String role = req.staffRole().trim().toUpperCase(Locale.ROOT);
        if (!VALID_STAFF_ROLES.contains(role)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported tournament staff role: " + role);
        }
        Integer isMember = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM organization_memberships WHERE organization_id = ? AND user_id = ? AND status = 'ACTIVE'",
                Integer.class,
                orgId,
                req.userId()
        );
        if (isMember == null || isMember == 0) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Staff user must be an active member of the organization.");
        }
        if (!staffRepo.existsByTournamentIdAndUserIdAndStaffRole(tournamentId, req.userId(), role)) {
            staffRepo.saveAndFlush(new TournamentStaffEntity(
                    UUID.randomUUID(), tournamentId, req.userId(), role, actorUserId, Instant.now()
            ));
            auditService.record(orgId, actorUserId, "TOURNAMENT_STAFF_ASSIGNED", "TOURNAMENT", tournamentId.toString(), null);
        }
        return listStaff(orgId, tournamentId);
    }

    @Transactional
    public void removeStaff(UUID orgId, UUID tournamentId, UUID staffId, UUID actorUserId) {
        findOwned(orgId, tournamentId);
        TournamentStaffEntity staff = staffRepo.findByIdAndTournamentId(staffId, tournamentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Staff assignment not found."));
        staffRepo.delete(staff);
        auditService.record(orgId, actorUserId, "TOURNAMENT_STAFF_REMOVED", "TOURNAMENT", tournamentId.toString(), null);
    }

    @Transactional
    public DeleteTournamentResponse deleteOrArchive(UUID orgId, UUID tournamentId, UUID actorUserId) {
        TournamentEntity entity = findOwned(orgId, tournamentId);
        if ("IN_PROGRESS".equals(entity.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Live tournament cannot be deleted while matches are in progress. Complete or cancel it first."
            );
        }

        Integer regs = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM registrations WHERE tournament_id = ?", Integer.class, tournamentId);
        Integer playedMatches = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM matches WHERE tournament_id = ? AND is_bye = FALSE AND status IN ('LIVE','IN_PROGRESS','COMPLETED')",
                Integer.class, tournamentId);
        Integer certs = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM certificates WHERE tournament_id = ?", Integer.class, tournamentId);
        Integer payments = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM payment_orders WHERE tournament_id = ?", Integer.class, tournamentId);

        boolean hasProtectedActivity = (regs != null && regs > 0)
                || (playedMatches != null && playedMatches > 0)
                || (certs != null && certs > 0)
                || (payments != null && payments > 0);

        if (!hasProtectedActivity) {
            tournamentRepo.delete(entity);
            auditService.record(orgId, actorUserId, "TOURNAMENT_DELETED", "TOURNAMENT", tournamentId.toString(),
                    "{\"name\":\"" + entity.getName().replace("\"", "'") + "\"}");
            return new DeleteTournamentResponse(tournamentId, "DELETED", "Tournament permanently deleted.");
        }

        String previousStatus = entity.getStatus();
        Instant now = Instant.now();
        String shortSuffix = "-archived-" + tournamentId.toString().substring(0, 8);
        String baseSlug = entity.getSlug() != null ? entity.getSlug() : "tournament";
        int maxBase = Math.max(1, 175 - shortSuffix.length());
        String archivedSlug = (baseSlug.length() > maxBase ? baseSlug.substring(0, maxBase) : baseSlug) + shortSuffix;

        entity.markArchived(actorUserId, archivedSlug, now);
        tournamentRepo.save(entity);
        historyRepo.save(new TournamentStatusHistoryEntity(
                UUID.randomUUID(), tournamentId, previousStatus, "ARCHIVED", actorUserId,
                "Archived by organization administrator", now
        ));
        auditService.record(orgId, actorUserId, "TOURNAMENT_ARCHIVED", "TOURNAMENT", tournamentId.toString(), null);
        return new DeleteTournamentResponse(
                tournamentId,
                "ARCHIVED",
                "Tournament has existing registrations or results and was archived safely."
        );
    }

    private TournamentEntity findOwned(UUID orgId, UUID tournamentId) {
        TournamentEntity entity = tournamentRepo.findByIdAndOrganizationId(tournamentId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found."));
        if (entity.getDeletedAt() != null || "ARCHIVED".equals(entity.getStatus())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found.");
        }
        return entity;
    }

    private ReadinessDto computeReadiness(TournamentEntity e) {
        List<String> missing = new java.util.ArrayList<>();
        if (e.getName() == null || e.getName().isBlank()) missing.add("Tournament name");
        if (e.getStartDate() == null) missing.add("Start date");
        if (e.getEndDate() == null) missing.add("End date");
        if (e.getVenueName() == null || e.getVenueName().isBlank()) missing.add("Venue name");
        if (categoryService.countActiveCategories(e.getId()) == 0) missing.add("At least 1 active competition category");
        return new ReadinessDto(missing.isEmpty(), missing);
    }

    private TournamentDetailDto toDetailDto(TournamentEntity e) {
        var categories = categoryService.listSummaryForTournament(e.getId());
        var staff = listStaff(e.getOrganizationId(), e.getId());
        var history = historyRepo.findByTournamentIdOrderByChangedAtDesc(e.getId()).stream()
                .map(h -> new StatusHistoryDto(h.getId(), h.getFromStatus(), h.getToStatus(), h.getReason(), h.getChangedAt()))
                .toList();
        return new TournamentDetailDto(
                e.getId(), e.getOrganizationId(), e.getSportId(), e.getRuleSetId(),
                e.getName(), e.getSlug(), e.getDescription(), e.getLevel(), e.getTournamentType(),
                e.getTagsJson(), e.getCustomFieldsJson(), e.getDuplicateRule(),
                e.getDefaultDrawFormat(), e.getDefaultSeparationMode(), e.getSeparationConfigJson(), e.getRegistrationFormTemplate(), e.getWizardPreferencesJson(),
                e.getVenueName(), e.getCity(), e.getCountry(), e.getTimezone(),
                e.getStartDate(), e.getEndDate(), e.getRegistrationOpensAt(), e.getRegistrationClosesAt(),
                e.getMaxPlayers(), e.isAllowWaitlist(), e.isPublicTournament(), e.isCheckInEnabled(), e.getBannerAssetId(),
                e.getLogoAssetId(), e.getCurrentWizardStep(), e.getStatus(), e.getPublishedAt(),
                categories, staff, history, computeReadiness(e), parseClubOptions(e.getClubOptionsJson()),
                e.isPlayerSelfEditEnabled(), e.getPlayerEditDeadline()
        );
    }

    private List<String> parseClubOptions(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            List<String> list = CLUB_MAPPER.readValue(json, new TypeReference<>() {});
            return list == null ? List.of() : list.stream()
                    .filter(s -> s != null && !s.isBlank())
                    .map(String::trim)
                    .toList();
        } catch (Exception ignored) {
            return List.of();
        }
    }

    private String serializeClubOptions(List<String> raw) {
        if (raw == null || raw.isEmpty()) return null;
        java.util.LinkedHashMap<String, String> dedup = new java.util.LinkedHashMap<>();
        for (String item : raw) {
            if (item == null) continue;
            String trimmed = item.trim();
            if (trimmed.isEmpty()) continue;
            if (trimmed.length() > 100) trimmed = trimmed.substring(0, 100);
            dedup.putIfAbsent(trimmed.toLowerCase(Locale.ROOT), trimmed);
            if (dedup.size() >= 200) break;
        }
        if (dedup.isEmpty()) return null;
        try {
            return CLUB_MAPPER.writeValueAsString(dedup.values());
        } catch (Exception ignored) {
            return null;
        }
    }

    private String resolveUniqueSlug(String candidate, UUID ignoreId) {
        String base = normalizeSlug(candidate);
        String slug = base;
        int suffix = 1;
        while (ignoreId == null ? tournamentRepo.existsBySlugIgnoreCase(slug) : tournamentRepo.existsBySlugIgnoreCaseAndIdNot(slug, ignoreId)) {
            slug = base + "-" + (++suffix);
        }
        return slug;
    }

    private String normalizeSlug(String raw) {
        String s = raw == null ? "tournament" : raw.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        return s.isBlank() ? "tournament" : (s.length() > 150 ? s.substring(0, 150) : s);
    }
}
