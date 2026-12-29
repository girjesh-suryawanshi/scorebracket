package com.tournamentos.categories;

import com.tournamentos.audit.AuditService;
import com.tournamentos.sports.SportService;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class CategoryService {

    private final TournamentCategoryRepository categoryRepo;
    private final CategoryRuleSetRepository ruleSetRepo;
    private final SportService sportService;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;

    CategoryService(
            TournamentCategoryRepository categoryRepo,
            CategoryRuleSetRepository ruleSetRepo,
            SportService sportService,
            AuditService auditService,
            JdbcTemplate jdbcTemplate
    ) {
        this.categoryRepo = categoryRepo;
        this.ruleSetRepo = ruleSetRepo;
        this.sportService = sportService;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
    }

    public record CategoryRuleDto(
            int bestOfGames,
            int pointsToWin,
            int capPoints,
            boolean winByTwo,
            int seededSlots,
            int walkoverGraceMinutes
    ) {
    }

    public record CategoryDto(
            UUID id,
            UUID tournamentId,
            String code,
            String name,
            String discipline,
            String matchFormat,
            String gender,
            String ageGroup,
            String subcategory,
            String eligibilityRulesJson,
            String customFieldsJson,
            String drawFormat,
            int maxEntries,
            long entryFeeMinor,
            String currency,
            String status,
            int sortOrder,
            long registeredCount,
            CategoryRuleDto rules
    ) {
    }

    public record CreateCategoryRequest(
            @Size(max = 32) String code,
            @NotBlank @Size(max = 140) String name,
            @NotBlank @Size(max = 32) String discipline,
            @NotBlank @Size(max = 16) String matchFormat,
            @NotBlank @Size(max = 24) String gender,
            @NotBlank @Size(max = 48) String ageGroup,
            @Size(max = 80) String subcategory,
            String eligibilityRulesJson,
            String customFieldsJson,
            @Size(max = 48) String drawFormat,
            @Min(2) int maxEntries,
            @Min(0) long entryFeeMinor,
            @Size(max = 8) String currency,
            @Size(max = 32) String status
    ) {
    }

    public record UpdateRuleRequest(
            @Min(1) int bestOfGames,
            @Min(5) int pointsToWin,
            @Min(11) int capPoints,
            boolean winByTwo,
            @Min(0) int seededSlots,
            @Min(5) int walkoverGraceMinutes
    ) {
    }

    @Transactional(readOnly = true)
    public List<CategoryDto> listForTournament(UUID orgId, UUID tournamentId) {
        assertTournamentOwned(orgId, tournamentId);
        return listSummaryForTournament(tournamentId);
    }

    @Transactional(readOnly = true)
    public List<CategoryDto> listSummaryForTournament(UUID tournamentId) {
        return categoryRepo.findByTournamentIdOrderBySortOrderAscCreatedAtAsc(tournamentId).stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public long countActiveCategories(UUID tournamentId) {
        return categoryRepo.countByTournamentIdAndStatus(tournamentId, "ACTIVE");
    }

    @Transactional
    public CategoryDto create(UUID orgId, UUID tournamentId, UUID actorUserId, CreateCategoryRequest req) {
        assertTournamentOwned(orgId, tournamentId);

        String discipline = req.discipline().trim().toUpperCase(Locale.ROOT);
        String matchFormat = req.matchFormat().trim().toUpperCase(Locale.ROOT);
        if (!"SINGLES".equals(matchFormat) && !"DOUBLES".equals(matchFormat)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "matchFormat must be SINGLES or DOUBLES.");
        }
        String gender = req.gender().trim().toUpperCase(Locale.ROOT);
        String ageGroup = req.ageGroup().trim().toUpperCase(Locale.ROOT);
        String trimmedName = req.name().trim();
        String normSubcategory = req.subcategory() != null && !req.subcategory().isBlank() ? req.subcategory().trim() : null;
        ensureNoDuplicateCategory(tournamentId, null, trimmedName, discipline, matchFormat, gender, ageGroup, normSubcategory, req.entryFeeMinor());

        String baseCode = (req.code() != null && !req.code().isBlank())
                ? req.code().trim().toUpperCase(Locale.ROOT)
                : (discipline + "-" + ageGroup).replaceAll("[^A-Z0-9-]+", "-");
        if (baseCode.length() > 28) {
            baseCode = baseCode.substring(0, 28);
        }
        String code = baseCode;
        int suffix = 1;
        while (categoryRepo.existsByTournamentIdAndCodeIgnoreCase(tournamentId, code)) {
            code = baseCode + "-" + (++suffix);
        }

        Instant now = Instant.now();
        int sortOrder = categoryRepo.findByTournamentIdOrderBySortOrderAscCreatedAtAsc(tournamentId).size() + 1;
        TournamentCategoryEntity catEntity = new TournamentCategoryEntity(
                UUID.randomUUID(),
                tournamentId,
                code,
                trimmedName,
                discipline,
                matchFormat,
                gender,
                ageGroup,
                req.drawFormat() != null && !req.drawFormat().isBlank() ? req.drawFormat().trim().toUpperCase(Locale.ROOT) : "KNOCKOUT",
                req.maxEntries(),
                req.entryFeeMinor(),
                req.currency() != null && !req.currency().isBlank() ? req.currency().trim().toUpperCase(Locale.ROOT) : "INR",
                req.status() != null && !req.status().isBlank() ? req.status().trim().toUpperCase(Locale.ROOT) : "ACTIVE",
                sortOrder,
                now
        );
        catEntity.setDynamicMetadata(
                normSubcategory,
                req.eligibilityRulesJson(),
                req.customFieldsJson()
        );
        TournamentCategoryEntity saved = categoryRepo.save(catEntity);

        UUID tournamentRuleSetId = findTournamentRuleSetId(tournamentId);
        var resolvedRule = sportService.resolveRuleSpec(tournamentRuleSetId);
        ruleSetRepo.save(new CategoryRuleSetEntity(
                UUID.randomUUID(),
                saved.getId(),
                resolvedRule.ruleSetId(),
                resolvedRule.bestOfGames(),
                resolvedRule.pointsToWin(),
                resolvedRule.capPoints(),
                resolvedRule.winByTwo(),
                resolvedRule.seededSlots(),
                resolvedRule.walkoverGraceMinutes(),
                resolvedRule.rulesJson(),
                now
        ));

        auditService.record(orgId, actorUserId, "TOURNAMENT_CATEGORY_CREATED", "TOURNAMENT_CATEGORY", saved.getId().toString(), null);
        return toDto(saved);
    }

    @Transactional
    public CategoryDto update(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId, CreateCategoryRequest req) {
        assertTournamentOwned(orgId, tournamentId);
        TournamentCategoryEntity entity = categoryRepo.findByIdAndTournamentId(categoryId, tournamentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found."));
        String matchFormat = req.matchFormat().trim().toUpperCase(Locale.ROOT);
        if (!"SINGLES".equals(matchFormat) && !"DOUBLES".equals(matchFormat)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "matchFormat must be SINGLES or DOUBLES.");
        }
        String discipline = req.discipline().trim().toUpperCase(Locale.ROOT);
        String gender = req.gender().trim().toUpperCase(Locale.ROOT);
        String ageGroup = req.ageGroup().trim().toUpperCase(Locale.ROOT);
        String trimmedName = req.name().trim();
        String normSubcategory = req.subcategory() != null && !req.subcategory().isBlank() ? req.subcategory().trim() : null;
        ensureNoDuplicateCategory(tournamentId, categoryId, trimmedName, discipline, matchFormat, gender, ageGroup, normSubcategory, req.entryFeeMinor());

        entity.update(
                trimmedName,
                discipline,
                matchFormat,
                gender,
                ageGroup,
                req.drawFormat() != null && !req.drawFormat().isBlank() ? req.drawFormat().trim().toUpperCase(Locale.ROOT) : entity.getDrawFormat(),
                req.maxEntries(),
                req.entryFeeMinor(),
                req.currency() != null && !req.currency().isBlank() ? req.currency().trim().toUpperCase(Locale.ROOT) : entity.getCurrency(),
                req.status() != null && !req.status().isBlank() ? req.status().trim().toUpperCase(Locale.ROOT) : entity.getStatus(),
                Instant.now()
        );
        entity.setDynamicMetadata(
                normSubcategory,
                req.eligibilityRulesJson() != null ? req.eligibilityRulesJson() : entity.getEligibilityRulesJson(),
                req.customFieldsJson() != null ? req.customFieldsJson() : entity.getCustomFieldsJson()
        );
        TournamentCategoryEntity saved = categoryRepo.save(entity);
        auditService.record(orgId, actorUserId, "TOURNAMENT_CATEGORY_UPDATED", "TOURNAMENT_CATEGORY", saved.getId().toString(), null);
        return toDto(saved);
    }

    /**
     * Propagates a tournament-level scoring preset change to categories still inheriting preset rules.
     */
    @Transactional
    public void syncTournamentRuleSet(UUID tournamentId, UUID previousRuleSetId, UUID nextRuleSetId) {
        if (nextRuleSetId == null) {
            return;
        }
        var resolved = sportService.resolveRuleSpec(nextRuleSetId);
        Instant now = Instant.now();
        for (TournamentCategoryEntity cat : categoryRepo.findByTournamentIdOrderBySortOrderAscCreatedAtAsc(tournamentId)) {
            ruleSetRepo.findByCategoryId(cat.getId()).ifPresent(rules -> {
                UUID currentSrc = rules.getSourceRuleSetId();
                boolean matchesPrevious = previousRuleSetId != null && previousRuleSetId.equals(currentSrc);
                boolean inheritsPreset = currentSrc == null || matchesPrevious || currentSrc.equals(nextRuleSetId)
                        || (rules.getBestOfGames() == 3 && rules.getPointsToWin() == 21 && rules.getCapPoints() == 30);
                if (inheritsPreset) {
                    rules.applyTournamentPreset(
                            resolved.ruleSetId(),
                            resolved.bestOfGames(),
                            resolved.pointsToWin(),
                            resolved.capPoints(),
                            resolved.winByTwo(),
                            rules.getSeededSlots(),
                            rules.getWalkoverGraceMinutes(),
                            resolved.rulesJson(),
                            now
                    );
                    ruleSetRepo.save(rules);
                }
            });
        }
    }

    private void ensureNoDuplicateCategory(
            UUID tournamentId,
            UUID ignoreCategoryId,
            String name,
            String discipline,
            String matchFormat,
            String gender,
            String ageGroup,
            String subcategory,
            long entryFeeMinor
    ) {
        String targetName = name.trim().toLowerCase(Locale.ROOT);
        String targetSub = subcategory != null ? subcategory.trim().toUpperCase(Locale.ROOT) : "";
        boolean isCustomDiscipline = "CUSTOM".equals(discipline) || "OTHER".equals(discipline);

        for (TournamentCategoryEntity existing : categoryRepo.findByTournamentIdOrderBySortOrderAscCreatedAtAsc(tournamentId)) {
            if (ignoreCategoryId != null && ignoreCategoryId.equals(existing.getId())) {
                continue;
            }
            if ("INACTIVE".equalsIgnoreCase(existing.getStatus()) || "ARCHIVED".equalsIgnoreCase(existing.getStatus())) {
                continue;
            }
            String existingName = existing.getName() != null ? existing.getName().trim().toLowerCase(Locale.ROOT) : "";
            if (targetName.equals(existingName)) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Duplicate category prevented: a category named '" + name.trim() + "' already exists in this tournament."
                );
            }
            if (!isCustomDiscipline) {
                String existingSub = existing.getSubcategory() != null ? existing.getSubcategory().trim().toUpperCase(Locale.ROOT) : "";
                boolean sameSignature = discipline.equalsIgnoreCase(existing.getDiscipline())
                        && matchFormat.equalsIgnoreCase(existing.getMatchFormat())
                        && gender.equalsIgnoreCase(existing.getGender())
                        && ageGroup.equalsIgnoreCase(existing.getAgeGroup())
                        && targetSub.equals(existingSub)
                        && entryFeeMinor == existing.getEntryFeeMinor();
                if (sameSignature) {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "Duplicate category prevented: an equivalent category ('" + existing.getName()
                                    + "') with the same discipline, format, gender, eligibility, and fee already exists."
                    );
                }
            }
        }
    }

    private UUID findTournamentRuleSetId(UUID tournamentId) {
        List<UUID> ids = jdbcTemplate.query(
                "SELECT rule_set_id FROM tournaments WHERE id = ?",
                (rs, rowNum) -> (UUID) rs.getObject("rule_set_id"),
                tournamentId
        );
        return ids.isEmpty() ? null : ids.get(0);
    }

    @Transactional
    public CategoryDto updateRules(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId, UpdateRuleRequest req) {
        assertTournamentOwned(orgId, tournamentId);
        TournamentCategoryEntity entity = categoryRepo.findByIdAndTournamentId(categoryId, tournamentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found."));
        CategoryRuleSetEntity rules = ruleSetRepo.findByCategoryId(categoryId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category rules not found."));
        if (req.capPoints() < req.pointsToWin()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "capPoints must be >= pointsToWin.");
        }
        String rulesJson = "{\"bestOfGames\":" + req.bestOfGames()
                + ",\"pointsToWin\":" + req.pointsToWin()
                + ",\"capPoints\":" + req.capPoints()
                + ",\"winByTwo\":" + req.winByTwo()
                + ",\"seededSlots\":" + req.seededSlots()
                + ",\"walkoverGraceMinutes\":" + req.walkoverGraceMinutes() + "}";
        rules.update(req.bestOfGames(), req.pointsToWin(), req.capPoints(), req.winByTwo(), req.seededSlots(), req.walkoverGraceMinutes(), rulesJson, Instant.now());
        ruleSetRepo.save(rules);
        auditService.record(orgId, actorUserId, "CATEGORY_RULES_UPDATED", "TOURNAMENT_CATEGORY", categoryId.toString(), null);
        return toDto(entity);
    }

    public record CategoryImpactDto(
            UUID categoryId,
            String categoryName,
            long activeRegistrations,
            long totalRegistrations,
            long drawsCount,
            long matchesCount,
            long schedulesCount,
            long standingsCount,
            boolean canHardDelete,
            String recommendation
    ) {
    }

    @Transactional(readOnly = true)
    public CategoryImpactDto getImpact(UUID orgId, UUID tournamentId, UUID categoryId) {
        assertTournamentOwned(orgId, tournamentId);
        TournamentCategoryEntity entity = categoryRepo.findByIdAndTournamentId(categoryId, tournamentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found."));
        long activeRegs = safeCount("SELECT COUNT(*) FROM registrations WHERE category_id = ? AND status NOT IN ('CANCELLED', 'REJECTED', 'WITHDRAWN')", categoryId);
        long totalRegs = safeCount("SELECT COUNT(*) FROM registrations WHERE category_id = ?", categoryId);
        long draws = safeCount("SELECT COUNT(*) FROM draws WHERE category_id = ?", categoryId);
        long matches = safeCount("SELECT COUNT(*) FROM matches WHERE category_id = ?", categoryId);
        long schedules = safeCount("SELECT COUNT(*) FROM match_schedules ms JOIN matches m ON m.id = ms.match_id WHERE m.category_id = ?", categoryId);
        long standings = safeCount("SELECT COUNT(*) FROM standings WHERE category_id = ?", categoryId);
        boolean canDelete = totalRegs == 0 && draws == 0 && matches == 0 && schedules == 0 && standings == 0;
        String recommendation = canDelete
                ? "No operational data exists. Safe to delete permanently."
                : "Operational records exist (" + totalRegs + " registrations, " + draws + " draws, " + matches + " matches, " + standings + " standings). Deactivate/archive instead of deleting.";
        return new CategoryImpactDto(categoryId, entity.getName(), activeRegs, totalRegs, draws, matches, schedules, standings, canDelete, recommendation);
    }

    @Transactional
    public CategoryDto deactivate(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId) {
        assertTournamentOwned(orgId, tournamentId);
        TournamentCategoryEntity entity = categoryRepo.findByIdAndTournamentId(categoryId, tournamentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found."));
        entity.update(
                entity.getName(), entity.getDiscipline(), entity.getMatchFormat(), entity.getGender(),
                entity.getAgeGroup(), entity.getDrawFormat(), entity.getMaxEntries(), entity.getEntryFeeMinor(),
                entity.getCurrency(), "ARCHIVED", Instant.now()
        );
        TournamentCategoryEntity saved = categoryRepo.save(entity);
        auditService.record(orgId, actorUserId, "TOURNAMENT_CATEGORY_DEACTIVATED", "TOURNAMENT_CATEGORY", categoryId.toString(), null);
        return toDto(saved);
    }

    @Transactional
    public void delete(UUID orgId, UUID tournamentId, UUID categoryId, UUID actorUserId) {
        assertTournamentOwned(orgId, tournamentId);
        TournamentCategoryEntity entity = categoryRepo.findByIdAndTournamentId(categoryId, tournamentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found."));
        CategoryImpactDto impact = getImpact(orgId, tournamentId, categoryId);
        if (!impact.canHardDelete()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, impact.recommendation());
        }
        categoryRepo.delete(entity);
        auditService.record(orgId, actorUserId, "TOURNAMENT_CATEGORY_DELETED", "TOURNAMENT_CATEGORY", categoryId.toString(), null);
    }

    private long safeCount(String sql, UUID id) {
        try {
            Long cnt = jdbcTemplate.queryForObject(sql, Long.class, id);
            return cnt != null ? cnt : 0L;
        } catch (Exception ignored) {
            return 0L;
        }
    }

    /**
     * Copies structural categories and scoring rules only (never registrations, players, or payments).
     */
    @Transactional
    public void duplicateCategoriesForTournament(UUID sourceTournamentId, UUID targetTournamentId) {
        Instant now = Instant.now();
        for (TournamentCategoryEntity src : categoryRepo.findByTournamentIdOrderBySortOrderAscCreatedAtAsc(sourceTournamentId)) {
            UUID newCatId = UUID.randomUUID();
            TournamentCategoryEntity copy = new TournamentCategoryEntity(
                    newCatId,
                    targetTournamentId,
                    src.getCode(),
                    src.getName(),
                    src.getDiscipline(),
                    src.getMatchFormat(),
                    src.getGender(),
                    src.getAgeGroup(),
                    src.getDrawFormat(),
                    src.getMaxEntries(),
                    src.getEntryFeeMinor(),
                    src.getCurrency(),
                    src.getStatus(),
                    src.getSortOrder(),
                    now
            );
            copy.setDynamicMetadata(src.getSubcategory(), src.getEligibilityRulesJson(), src.getCustomFieldsJson());
            categoryRepo.save(copy);
            ruleSetRepo.findByCategoryId(src.getId()).ifPresent(r -> ruleSetRepo.save(new CategoryRuleSetEntity(
                    UUID.randomUUID(),
                    newCatId,
                    r.getSourceRuleSetId(),
                    r.getBestOfGames(),
                    r.getPointsToWin(),
                    r.getCapPoints(),
                    r.isWinByTwo(),
                    r.getSeededSlots(),
                    r.getWalkoverGraceMinutes(),
                    r.getRulesJson(),
                    now
            )));
        }
    }

    private void assertTournamentOwned(UUID orgId, UUID tournamentId) {
        Integer cnt = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM tournaments WHERE id = ? AND organization_id = ?",
                Integer.class,
                tournamentId,
                orgId
        );
        if (cnt == null || cnt == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found in active organization.");
        }
    }

    private CategoryDto toDto(TournamentCategoryEntity e) {
        CategoryRuleDto ruleDto = ruleSetRepo.findByCategoryId(e.getId())
                .map(r -> new CategoryRuleDto(
                        r.getBestOfGames(), r.getPointsToWin(), r.getCapPoints(),
                        r.isWinByTwo(), r.getSeededSlots(), r.getWalkoverGraceMinutes()))
                .orElse(new CategoryRuleDto(3, 21, 30, true, 4, 15));
        long registeredCount = countRegistrationsIfPresent(e.getId());
        return new CategoryDto(
                e.getId(), e.getTournamentId(), e.getCode(), e.getName(),
                e.getDiscipline(), e.getMatchFormat(), e.getGender(), e.getAgeGroup(),
                e.getSubcategory(), e.getEligibilityRulesJson(), e.getCustomFieldsJson(),
                e.getDrawFormat(), e.getMaxEntries(), e.getEntryFeeMinor(), e.getCurrency(),
                e.getStatus(), e.getSortOrder(), registeredCount, ruleDto
        );
    }

    private long countRegistrationsIfPresent(UUID categoryId) {
        Integer exists = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'registrations'",
                Integer.class
        );
        if (exists == null || exists == 0) {
            return 0L;
        }
        Long count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM registrations WHERE category_id = ? AND status NOT IN ('CANCELLED', 'REJECTED')",
                Long.class,
                categoryId
        );
        return count != null ? count : 0L;
    }
}
