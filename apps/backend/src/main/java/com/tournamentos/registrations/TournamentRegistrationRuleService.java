package com.tournamentos.registrations;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tournamentos.audit.AuditService;
import com.tournamentos.categories.CategoryService;
import com.tournamentos.players.PlayerService;
import com.tournamentos.shared.TokenHashUtil;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Period;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

@Service
public class TournamentRegistrationRuleService {

    public static final Set<String> BUILTIN_IDENTITY_ATTRIBUTES = Set.of(
            "full_name", "first_name", "last_name", "date_of_birth", "email", "phone",
            "gender", "club_name", "city", "player_code", "organization_id"
    );

    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;
    private final DynamicRegistrationFormService dynamicFormService;
    private final CategoryService categoryService;
    private final PlayerService playerService;
    private final AuditService auditService;

    public TournamentRegistrationRuleService(
            JdbcTemplate jdbcTemplate,
            ObjectMapper objectMapper,
            DynamicRegistrationFormService dynamicFormService,
            CategoryService categoryService,
            PlayerService playerService,
            AuditService auditService
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
        this.dynamicFormService = dynamicFormService;
        this.categoryService = categoryService;
        this.playerService = playerService;
        this.auditService = auditService;
    }

    public record UniqueIdentityRuleConfig(
            boolean enabled,
            String mode,
            String scope,
            List<String> attributeKeys,
            boolean mandatoryOnRegistration,
            String legacyDuplicateRule
    ) {
        public static UniqueIdentityRuleConfig legacyDefault(String legacyRule) {
            return new UniqueIdentityRuleConfig(
                    false,
                    "LEGACY",
                    "CATEGORY",
                    List.of(),
                    false,
                    legacyRule != null && !legacyRule.isBlank() ? legacyRule.trim().toUpperCase(Locale.ROOT) : "PLAYER_CATEGORY"
            );
        }
    }

    public record RestrictedCombinationConfig(
            UUID categoryIdA,
            UUID categoryIdB,
            String reason
    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record PerCategoryParticipationRuleConfig(
            UUID sourceCategoryId,
            List<UUID> allowedAdditionalCategoryIds,
            List<UUID> restrictedCategoryIds,
            Integer maxAdditionalCategories,
            boolean allowUnlimited
    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ParticipationOverrideRuleConfig(
            String id,
            String label,
            String gender,
            Integer minAge,
            Integer maxAge,
            Boolean matchVeteranCategory,
            String customFieldKey,
            String customFieldValue,
            Integer maxCategoriesPerPlayer,
            boolean allowUnlimited,
            List<UUID> allowedCategoryIds
    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CategoryExceptionRuleConfig(
            String id,
            UUID categoryId,
            String label,
            boolean bypassAgeCriteria,
            boolean exemptFromMaxLimit
    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CategoryLimitRuleConfig(
            boolean enabled,
            Integer maxCategoriesPerPlayer,
            String limitScope,
            Map<String, Integer> groupMaxLimits,
            List<UUID> eligibleCategoryIds,
            List<RestrictedCombinationConfig> restrictedCombinations,
            List<PerCategoryParticipationRuleConfig> perCategoryRules,
            List<ParticipationOverrideRuleConfig> segmentOverrides,
            List<CategoryExceptionRuleConfig> categoryExceptions
    ) {
        public CategoryLimitRuleConfig(
                boolean enabled,
                Integer maxCategoriesPerPlayer,
                String limitScope,
                Map<String, Integer> groupMaxLimits,
                List<UUID> eligibleCategoryIds,
                List<RestrictedCombinationConfig> restrictedCombinations
        ) {
            this(enabled, maxCategoriesPerPlayer, limitScope, groupMaxLimits, eligibleCategoryIds, restrictedCombinations, List.of(), List.of(), List.of());
        }

        public CategoryLimitRuleConfig(
                boolean enabled,
                Integer maxCategoriesPerPlayer,
                String limitScope,
                Map<String, Integer> groupMaxLimits,
                List<UUID> eligibleCategoryIds,
                List<RestrictedCombinationConfig> restrictedCombinations,
                List<PerCategoryParticipationRuleConfig> perCategoryRules
        ) {
            this(enabled, maxCategoriesPerPlayer, limitScope, groupMaxLimits, eligibleCategoryIds, restrictedCombinations, perCategoryRules, List.of(), List.of());
        }

        public CategoryLimitRuleConfig(
                boolean enabled,
                Integer maxCategoriesPerPlayer,
                String limitScope,
                Map<String, Integer> groupMaxLimits,
                List<UUID> eligibleCategoryIds,
                List<RestrictedCombinationConfig> restrictedCombinations,
                List<PerCategoryParticipationRuleConfig> perCategoryRules,
                List<ParticipationOverrideRuleConfig> segmentOverrides
        ) {
            this(enabled, maxCategoriesPerPlayer, limitScope, groupMaxLimits, eligibleCategoryIds, restrictedCombinations, perCategoryRules, segmentOverrides, List.of());
        }

        public static CategoryLimitRuleConfig unlimitedDefault() {
            return new CategoryLimitRuleConfig(false, null, "TOURNAMENT", Map.of(), List.of(), List.of(), List.of(), List.of(), List.of());
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record PartnerEligibilityCheckInput(
            String fullName,
            String email,
            String phone,
            String gender,
            LocalDate dateOfBirth,
            Boolean partnerWanted,
            List<DynamicRegistrationFormService.CustomValueInput> customValues
    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record EligibilityPreCheckRequest(
            List<UUID> selectedCategoryIds,
            String fullName,
            String email,
            String phone,
            String gender,
            LocalDate dateOfBirth,
            String clubName,
            List<DynamicRegistrationFormService.CustomValueInput> customValues,
            PartnerEligibilityCheckInput partner
    ) {}

    public record EligibilityIssueDto(
            String severity,
            String scope,
            UUID categoryId,
            String fieldKey,
            String title,
            String message
    ) {}

    public record EligibilityPreCheckResponse(
            boolean eligible,
            boolean identityRuleActive,
            List<String> identityAttributeKeys,
            List<String> identityAttributeLabels,
            boolean identityProvided,
            String appliedRuleLabel,
            Integer allowedMaxCategories,
            boolean unlimitedCategories,
            int existingCategoryCount,
            List<String> existingCategoryNames,
            int selectedNewCategoryCount,
            Integer remainingSlots,
            List<EligibilityIssueDto> issues,
            String summaryBanner
    ) {}

    public record IdentifiableAttributeOptionDto(
            String key,
            String label,
            String source,
            boolean customField,
            boolean requiredInForm
    ) {}

    public record IdentityConflictDto(
            String identityLabel,
            List<String> affectedRegistrations,
            String conflictType,
            String message
    ) {}

    public record CategoryLimitConflictDto(
            UUID playerId,
            String playerName,
            int currentCategoryCount,
            int allowedMax,
            List<String> registeredCategories,
            String message
    ) {}

    public record RuleImpactPreviewDto(
            boolean validConfiguration,
            List<String> configErrors,
            boolean hasConflicts,
            String tournamentStatus,
            List<String> warnings,
            List<IdentityConflictDto> identityConflicts,
            List<CategoryLimitConflictDto> categoryLimitConflicts,
            String previewSummary
    ) {}

    public record RuleAuditLogDto(
            UUID id,
            String ruleDomain,
            String action,
            String previousValueJson,
            String newValueJson,
            int conflictCount,
            String resolutionPolicy,
            String reason,
            Instant createdAt
    ) {}

    public record TournamentRulesOverviewDto(
            UUID tournamentId,
            String tournamentName,
            String tournamentStatus,
            UniqueIdentityRuleConfig uniqueIdentityRule,
            CategoryLimitRuleConfig categoryLimitRule,
            String ruleSummaryText,
            List<IdentifiableAttributeOptionDto> availableAttributes,
            List<CategoryService.CategoryDto> availableCategories,
            List<RuleAuditLogDto> auditLogs
    ) {}

    public record UpdateTournamentRulesRequest(
            UniqueIdentityRuleConfig uniqueIdentityRule,
            CategoryLimitRuleConfig categoryLimitRule,
            boolean confirmApply,
            String resolutionPolicy,
            String reason
    ) {}

    @Transactional(readOnly = true)
    public TournamentRulesOverviewDto getOverview(UUID orgId, UUID tournamentId) {
        Map<String, Object> t = requireTournament(orgId, tournamentId);
        UniqueIdentityRuleConfig uniqueRule = parseUniqueRule(
                asString(t.get("unique_identity_rule_json")),
                asString(t.get("duplicate_rule"))
        );
        CategoryLimitRuleConfig limitRule = parseLimitRule(asString(t.get("category_limit_rule_json")));
        List<IdentifiableAttributeOptionDto> attrs = listAvailableAttributes(orgId, tournamentId);
        List<CategoryService.CategoryDto> cats = categoryService.listForTournament(orgId, tournamentId);
        List<RuleAuditLogDto> logs = loadAuditLogs(orgId, tournamentId);
        return new TournamentRulesOverviewDto(
                tournamentId,
                String.valueOf(t.get("name")),
                String.valueOf(t.get("status")),
                uniqueRule,
                limitRule,
                buildSummaryText(uniqueRule, limitRule, attrs),
                attrs,
                cats,
                logs
        );
    }

    @Transactional(readOnly = true)
    public RuleImpactPreviewDto previewImpact(
            UUID orgId,
            UUID tournamentId,
            UniqueIdentityRuleConfig proposedUnique,
            CategoryLimitRuleConfig proposedLimit
    ) {
        Map<String, Object> t = requireTournament(orgId, tournamentId);
        String tStatus = String.valueOf(t.get("status"));
        List<IdentifiableAttributeOptionDto> attrs = listAvailableAttributes(orgId, tournamentId);

        UniqueIdentityRuleConfig uRule = normalizeUniqueRule(proposedUnique, asString(t.get("duplicate_rule")));
        CategoryLimitRuleConfig lRule = normalizeLimitRule(proposedLimit);

        List<String> configErrors = validateConfiguration(orgId, tournamentId, uRule, lRule, attrs);
        if (!configErrors.isEmpty()) {
            return new RuleImpactPreviewDto(
                    false, configErrors, false, tStatus, List.of(), List.of(), List.of(),
                    "Configuration incomplete: " + String.join(" ", configErrors)
            );
        }

        List<String> warnings = new ArrayList<>();
        if (!"DRAFT".equalsIgnoreCase(tStatus)) {
            warnings.add("Tournament is currently " + tStatus + ". Existing completed matches and historical results remain protected.");
        }

        List<IdentityConflictDto> idConflicts = analyzeUniqueIdentityConflicts(orgId, tournamentId, uRule);
        List<CategoryLimitConflictDto> catConflicts = analyzeCategoryLimitConflicts(orgId, tournamentId, lRule);
        boolean hasConflicts = !idConflicts.isEmpty() || !catConflicts.isEmpty();

        return new RuleImpactPreviewDto(
                true,
                List.of(),
                hasConflicts,
                tStatus,
                warnings,
                idConflicts,
                catConflicts,
                buildSummaryText(uRule, lRule, attrs)
        );
    }

    @Transactional
    public TournamentRulesOverviewDto updateRules(
            UUID orgId,
            UUID tournamentId,
            UUID actorUserId,
            UpdateTournamentRulesRequest req
    ) {
        Map<String, Object> t = requireTournament(orgId, tournamentId);
        String prevUniqueJson = asString(t.get("unique_identity_rule_json"));
        String prevLimitJson = asString(t.get("category_limit_rule_json"));
        String prevLegacy = asString(t.get("duplicate_rule"));

        UniqueIdentityRuleConfig uRule = normalizeUniqueRule(req.uniqueIdentityRule(), prevLegacy);
        CategoryLimitRuleConfig lRule = normalizeLimitRule(req.categoryLimitRule());
        List<IdentifiableAttributeOptionDto> attrs = listAvailableAttributes(orgId, tournamentId);

        List<String> configErrors = validateConfiguration(orgId, tournamentId, uRule, lRule, attrs);
        if (!configErrors.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, String.join(" ", configErrors));
        }

        RuleImpactPreviewDto impact = previewImpact(orgId, tournamentId, uRule, lRule);
        String policy = (req.resolutionPolicy() == null || req.resolutionPolicy().isBlank())
                ? "FUTURE_ONLY"
                : req.resolutionPolicy().trim().toUpperCase(Locale.ROOT);
        int totalConflicts = impact.identityConflicts().size() + impact.categoryLimitConflicts().size();

        if (impact.hasConflicts()) {
            if (!req.confirmApply()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Rule change affects " + totalConflicts + " existing registration conflict(s). Confirm policy (FUTURE_ONLY) or resolve existing conflicts first.");
            }
            if ("STRICT_VALIDATED".equals(policy)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Cannot enforce STRICT_VALIDATED while " + totalConflicts + " existing registration conflicts remain.");
            }
        }

        String nextUniqueJson = writeJson(uRule);
        String nextLimitJson = writeJson(lRule);
        String legacySync = "LEGACY".equals(uRule.mode()) && uRule.legacyDuplicateRule() != null
                ? uRule.legacyDuplicateRule()
                : (uRule.enabled() ? mapLegacyEquivalent(uRule) : (prevLegacy != null ? prevLegacy : "PLAYER_CATEGORY"));

        jdbcTemplate.update("""
                UPDATE tournaments
                SET unique_identity_rule_json = ?,
                    category_limit_rule_json = ?,
                    duplicate_rule = ?,
                    updated_at = NOW()
                WHERE id = ? AND organization_id = ?
                """,
                nextUniqueJson, nextLimitJson, legacySync, tournamentId, orgId
        );

        if (!uRule.enabled() || "LEGACY".equals(uRule.mode())) {
            jdbcTemplate.update("UPDATE registration_identity_keys SET active_flag = FALSE WHERE tournament_id = ?", tournamentId);
        } else if (!impact.hasConflicts() || "STRICT_VALIDATED".equals(policy)) {
            rebuildIdentityKeysForActiveRegistrations(orgId, tournamentId, uRule);
        }

        String reason = req.reason() != null && !req.reason().isBlank() ? req.reason().trim() : "Updated tournament rules";
        if (!Objects.equals(prevUniqueJson, nextUniqueJson) || !Objects.equals(prevLegacy, legacySync)) {
            recordRuleAudit(orgId, tournamentId, actorUserId, "UNIQUE_IDENTITY", "UPDATED",
                    prevUniqueJson != null ? prevUniqueJson : "{\"legacyDuplicateRule\":\"" + prevLegacy + "\"}",
                    nextUniqueJson, impact.identityConflicts().size(), policy, reason);
        }
        if (!Objects.equals(prevLimitJson, nextLimitJson)) {
            recordRuleAudit(orgId, tournamentId, actorUserId, "CATEGORY_LIMIT", "UPDATED",
                    prevLimitJson, nextLimitJson, impact.categoryLimitConflicts().size(), policy, reason);
        }
        auditService.record(orgId, actorUserId, "TOURNAMENT_REGISTRATION_RULES_UPDATED", "TOURNAMENT", tournamentId.toString(), null);
        return getOverview(orgId, tournamentId);
    }

    @Transactional
    public TournamentRulesOverviewDto deactivateOrResetRules(
            UUID orgId,
            UUID tournamentId,
            UUID actorUserId,
            String domain,
            boolean confirmApply,
            String reason
    ) {
        Map<String, Object> t = requireTournament(orgId, tournamentId);
        String d = domain == null ? "ALL" : domain.trim().toUpperCase(Locale.ROOT);
        long activeRegs = countActiveRegistrations(tournamentId);
        if (activeRegs > 0 && !confirmApply) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    activeRegs + " active registrations exist in this tournament. Confirm before deactivating or resetting rules.");
        }

        String prevUniqueJson = asString(t.get("unique_identity_rule_json"));
        String prevLimitJson = asString(t.get("category_limit_rule_json"));
        String cleanReason = reason != null && !reason.isBlank() ? reason.trim() : "Deactivated custom rule";

        if ("UNIQUE_IDENTITY".equals(d) || "ALL".equals(d)) {
            jdbcTemplate.update("""
                    UPDATE tournaments SET unique_identity_rule_json = NULL, duplicate_rule = 'PLAYER_CATEGORY', updated_at = NOW()
                    WHERE id = ? AND organization_id = ?
                    """, tournamentId, orgId);
            jdbcTemplate.update("UPDATE registration_identity_keys SET active_flag = FALSE WHERE tournament_id = ?", tournamentId);
            recordRuleAudit(orgId, tournamentId, actorUserId, "UNIQUE_IDENTITY", "DEACTIVATED",
                    prevUniqueJson, null, 0, "FUTURE_ONLY", cleanReason);
        }
        if ("CATEGORY_LIMIT".equals(d) || "ALL".equals(d)) {
            jdbcTemplate.update("""
                    UPDATE tournaments SET category_limit_rule_json = NULL, updated_at = NOW()
                    WHERE id = ? AND organization_id = ?
                    """, tournamentId, orgId);
            recordRuleAudit(orgId, tournamentId, actorUserId, "CATEGORY_LIMIT", "DEACTIVATED",
                    prevLimitJson, null, 0, "FUTURE_ONLY", cleanReason);
        }
        auditService.record(orgId, actorUserId, "TOURNAMENT_REGISTRATION_RULES_RESET", "TOURNAMENT", tournamentId.toString(), null);
        return getOverview(orgId, tournamentId);
    }

    /**
     * Enforces configured Simple/Composite Unique Player Identification and acquires concurrency-safe DB locks.
     */
    @Transactional
    public void validateAndLockUniqueIdentity(
            UUID orgId,
            UUID tournamentId,
            UUID categoryId,
            UUID registrationId,
            UUID playerId,
            List<DynamicRegistrationFormService.CustomValueInput> customValues,
            String subjectLabel,
            boolean maskPrivateInfo
    ) {
        Map<String, Object> t = requireTournament(orgId, tournamentId);
        UniqueIdentityRuleConfig uRule = parseUniqueRule(
                asString(t.get("unique_identity_rule_json")),
                asString(t.get("duplicate_rule"))
        );
        if (!uRule.enabled() || "LEGACY".equals(uRule.mode()) || uRule.attributeKeys() == null || uRule.attributeKeys().isEmpty()) {
            return;
        }

        Map<String, String> valueMap = buildNormalizedAttributeMap(orgId, playerId, registrationId, customValues);
        ResolvedKey resolved = computeIdentityKey(uRule, valueMap, subjectLabel);
        if (resolved == null) {
            // Optional rule attribute was completely blank; never treat two blank optional fields as duplicates
            return;
        }

        String conflictMsg = maskPrivateInfo
                ? "Duplicate registration prevented by tournament identification rule (" + buildReadableRuleName(uRule) + ")."
                : subjectLabel + " matches an existing registration under Unique Identification Rule (" + buildReadableRuleName(uRule) + ").";

        String advisorySeed = ("ORGANIZATION".equals(uRule.scope()) ? orgId : tournamentId) + "::" + resolved.hash;
        jdbcTemplate.queryForObject(
                "SELECT 1 FROM (SELECT pg_advisory_xact_lock(hashtext(?))) AS lock_acquired",
                Integer.class,
                advisorySeed
        );

        // Allow the same verified playerId to enter additional distinct categories up to maxCategoriesPerPlayer;
        // block any different playerId claiming this identity or any duplicate inside the same category.
        Integer lockCount;
        if ("ORGANIZATION".equals(uRule.scope())) {
            lockCount = jdbcTemplate.queryForObject("""
                    SELECT COUNT(*) FROM registration_identity_keys
                    WHERE organization_id = ? AND scope_type = 'ORGANIZATION' AND identity_key_hash = ?
                      AND active_flag = TRUE AND registration_id <> ?
                      AND (category_id = ? OR player_id <> ?)
                    """, Integer.class, orgId, resolved.hash, registrationId, categoryId, playerId);
        } else if ("TOURNAMENT".equals(uRule.scope())) {
            lockCount = jdbcTemplate.queryForObject("""
                    SELECT COUNT(*) FROM registration_identity_keys
                    WHERE tournament_id = ? AND scope_type = 'TOURNAMENT' AND identity_key_hash = ?
                      AND active_flag = TRUE AND registration_id <> ?
                      AND (category_id = ? OR player_id <> ?)
                    """, Integer.class, tournamentId, resolved.hash, registrationId, categoryId, playerId);
        } else {
            lockCount = jdbcTemplate.queryForObject("""
                    SELECT COUNT(*) FROM registration_identity_keys
                    WHERE tournament_id = ? AND category_id = ? AND scope_type = 'CATEGORY' AND identity_key_hash = ? AND active_flag = TRUE AND registration_id <> ?
                    """, Integer.class, tournamentId, categoryId, resolved.hash, registrationId);
        }
        if (lockCount != null && lockCount > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, conflictMsg);
        }

        // Scan active existing registrations that either predate this rule or were indexed under a prior attribute set
        checkExistingRegistrationsWithoutLocks(orgId, tournamentId, categoryId, registrationId, playerId, uRule, resolved.hash, conflictMsg);

        try {
            jdbcTemplate.update("""
                    INSERT INTO registration_identity_keys
                        (id, organization_id, tournament_id, category_id, registration_id, player_id, scope_type, rule_mode, identity_key_hash, identity_label, active_flag, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, NOW())
                    """,
                    UUID.randomUUID(),
                    orgId,
                    tournamentId,
                    categoryId,
                    registrationId,
                    playerId,
                    uRule.scope(),
                    uRule.mode(),
                    resolved.hash,
                    resolved.displayLabel
            );
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, conflictMsg);
        }
    }

    @Transactional
    public void deactivateIdentityKeysForRegistration(UUID registrationId) {
        jdbcTemplate.update("UPDATE registration_identity_keys SET active_flag = FALSE WHERE registration_id = ?", registrationId);
    }

    /**
     * Enforces configured maximum categories per player, group caps, and restricted category combinations.
     */
    @Transactional(readOnly = true)
    public boolean isCategoryAgeBypassed(UUID orgId, UUID tournamentId, UUID categoryId) {
        if (categoryId == null) return false;
        Map<String, Object> t = requireTournament(orgId, tournamentId);
        CategoryLimitRuleConfig lRule = parseLimitRule(asString(t.get("category_limit_rule_json")));
        return isAgeBypassed(lRule, categoryId);
    }

    public boolean isAgeBypassed(CategoryLimitRuleConfig lRule, UUID categoryId) {
        if (lRule == null || !lRule.enabled() || categoryId == null || lRule.categoryExceptions() == null) return false;
        return lRule.categoryExceptions().stream()
                .anyMatch(ex -> ex != null && categoryId.equals(ex.categoryId()) && ex.bypassAgeCriteria());
    }

    public boolean isExemptFromMaxLimit(CategoryLimitRuleConfig lRule, UUID categoryId) {
        if (lRule == null || !lRule.enabled() || categoryId == null || lRule.categoryExceptions() == null) return false;
        return lRule.categoryExceptions().stream()
                .anyMatch(ex -> ex != null && categoryId.equals(ex.categoryId()) && ex.exemptFromMaxLimit());
    }

    private int countCountedCategories(CategoryLimitRuleConfig lRule, Collection<UUID> categoryIds) {
        if (categoryIds == null || categoryIds.isEmpty()) return 0;
        int count = 0;
        for (UUID cid : categoryIds) {
            if (cid != null && !isExemptFromMaxLimit(lRule, cid)) {
                count++;
            }
        }
        return count;
    }

    @Transactional(readOnly = true)
    public void validateCategoryParticipationLimits(
            UUID orgId,
            UUID tournamentId,
            UUID targetCategoryId,
            UUID playerId,
            UUID excludingRegistrationId,
            String subjectLabel,
            boolean maskPrivateInfo
    ) {
        Map<String, Object> t = requireTournament(orgId, tournamentId);
        CategoryLimitRuleConfig lRule = parseLimitRule(asString(t.get("category_limit_rule_json")));
        if (!lRule.enabled()) {
            return;
        }

        if (lRule.eligibleCategoryIds() != null && !lRule.eligibleCategoryIds().isEmpty()
                && !lRule.eligibleCategoryIds().contains(targetCategoryId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Selected category is not included in the tournament's eligible participation categories.");
        }

        List<Map<String, Object>> activeCats = loadPlayerActiveCategories(tournamentId, playerId, excludingRegistrationId);
        Set<UUID> existingCatIds = new LinkedHashSet<>();
        List<String> existingCatNames = new ArrayList<>();
        Map<String, Integer> groupCounts = new HashMap<>();

        for (Map<String, Object> row : activeCats) {
            UUID cid = (UUID) row.get("category_id");
            if (!targetCategoryId.equals(cid) && existingCatIds.add(cid)) {
                existingCatNames.add(String.valueOf(row.get("name")));
                String grp = classifyCategoryGroup(
                        asString(row.get("discipline")),
                        asString(row.get("match_format")),
                        asString(row.get("gender")),
                        asString(row.get("age_group"))
                );
                groupCounts.merge(grp, 1, Integer::sum);
                if ("WEIGHT_RUN".equals(grp)) {
                    String fmtGrp = classifyFormatOnly(asString(row.get("discipline")), asString(row.get("match_format")), asString(row.get("gender")));
                    groupCounts.merge(fmtGrp, 1, Integer::sum);
                }
            }
        }

        EffectiveLimitPolicy policy = resolveEffectivePolicyForPlayerId(orgId, playerId, lRule, Set.of(targetCategoryId));
        boolean targetExempt = isExemptFromMaxLimit(lRule, targetCategoryId);
        int countedExisting = countCountedCategories(lRule, existingCatIds);
        if (!targetExempt && !policy.unlimited && policy.maxCategories != null && countedExisting >= policy.maxCategories) {
            int remaining = Math.max(0, policy.maxCategories - countedExisting);
            String catsList = maskPrivateInfo ? countedExisting + " categories" : String.join(", ", existingCatNames);
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    subjectLabel + " has reached the limit under " + policy.ruleLabel + " (max " + policy.maxCategories
                            + " categories; currently registered in " + catsList + "; " + remaining + " slots remaining).");
        }
        if (!targetExempt && policy.allowedCategoryIds != null && !policy.allowedCategoryIds.isEmpty()
                && !policy.allowedCategoryIds.contains(targetCategoryId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    subjectLabel + ": Selected category is not permitted under " + policy.ruleLabel + ".");
        }

        if (lRule.groupMaxLimits() != null && !lRule.groupMaxLimits().isEmpty()) {
            Map<String, Object> targetRow = jdbcTemplate.queryForMap(
                    "SELECT name, discipline, match_format, gender, age_group FROM tournament_categories WHERE id = ?",
                    targetCategoryId
            );
            String targetGrp = classifyCategoryGroup(
                    asString(targetRow.get("discipline")),
                    asString(targetRow.get("match_format")),
                    asString(targetRow.get("gender")),
                    asString(targetRow.get("age_group"))
            );
            Integer cap = lRule.groupMaxLimits().get(targetGrp);
            if (cap != null && cap > 0 && groupCounts.getOrDefault(targetGrp, 0) >= cap) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        subjectLabel + " already reached the maximum of " + cap + " registration(s) in " + targetGrp + " categories.");
            }
            if ("WEIGHT_RUN".equals(targetGrp)) {
                String fmtGrp = classifyFormatOnly(
                        asString(targetRow.get("discipline")),
                        asString(targetRow.get("match_format")),
                        asString(targetRow.get("gender"))
                );
                Integer fmtCap = lRule.groupMaxLimits().get(fmtGrp);
                if (fmtCap != null && fmtCap > 0 && groupCounts.getOrDefault(fmtGrp, 0) >= fmtCap) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            subjectLabel + " already reached the maximum of " + fmtCap + " registration(s) in " + fmtGrp + " categories.");
                }
            }
        }

        if (lRule.restrictedCombinations() != null) {
            for (RestrictedCombinationConfig rc : lRule.restrictedCombinations()) {
                if (rc.categoryIdA() == null || rc.categoryIdB() == null) continue;
                boolean matchesA = targetCategoryId.equals(rc.categoryIdA()) && existingCatIds.contains(rc.categoryIdB());
                boolean matchesB = targetCategoryId.equals(rc.categoryIdB()) && existingCatIds.contains(rc.categoryIdA());
                if (matchesA || matchesB) {
                    String why = (rc.reason() != null && !rc.reason().isBlank())
                            ? rc.reason().trim()
                            : "Configured tournament rules disallow entering both selected categories.";
                    throw new ResponseStatusException(HttpStatus.CONFLICT, subjectLabel + ": " + why);
                }
            }
        }

        if (lRule.perCategoryRules() != null && !lRule.perCategoryRules().isEmpty()) {
            enforcePerCategoryMatrix(lRule.perCategoryRules(), targetCategoryId, existingCatIds, subjectLabel);
        }
    }

    /**
     * Validates a candidate multi-category selection together against tournament category participation limits
     * and per-category participation rules before persisting any entries.
     */
    @Transactional(readOnly = true)
    public void validateBatchCategorySelection(
            UUID orgId,
            UUID tournamentId,
            UUID playerId,
            List<UUID> selectedCategoryIds,
            String subjectLabel,
            boolean maskPrivateInfo
    ) {
        if (selectedCategoryIds == null || selectedCategoryIds.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "At least one category must be selected.");
        }
        Map<String, Object> t = requireTournament(orgId, tournamentId);
        CategoryLimitRuleConfig lRule = parseLimitRule(asString(t.get("category_limit_rule_json")));
        if (!lRule.enabled()) {
            return;
        }
        List<Map<String, Object>> activeCats = playerId != null
                ? loadPlayerActiveCategories(tournamentId, playerId, null)
                : List.of();
        Set<UUID> combinedIds = new LinkedHashSet<>();
        for (Map<String, Object> row : activeCats) {
            combinedIds.add((UUID) row.get("category_id"));
        }
        for (UUID cand : selectedCategoryIds) {
            if (lRule.eligibleCategoryIds() != null && !lRule.eligibleCategoryIds().isEmpty()
                    && !lRule.eligibleCategoryIds().contains(cand)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "One of the selected categories is not eligible under tournament participation rules.");
            }
            if (lRule.restrictedCombinations() != null) {
                for (RestrictedCombinationConfig rc : lRule.restrictedCombinations()) {
                    if (rc.categoryIdA() != null && rc.categoryIdB() != null
                            && ((cand.equals(rc.categoryIdA()) && combinedIds.contains(rc.categoryIdB()))
                            || (cand.equals(rc.categoryIdB()) && combinedIds.contains(rc.categoryIdA())))) {
                        String why = (rc.reason() != null && !rc.reason().isBlank())
                                ? rc.reason().trim()
                                : "Selected categories cannot be combined under tournament rules.";
                        throw new ResponseStatusException(HttpStatus.CONFLICT, subjectLabel + ": " + why);
                    }
                }
            }
            if (lRule.perCategoryRules() != null && !lRule.perCategoryRules().isEmpty()) {
                enforcePerCategoryMatrix(lRule.perCategoryRules(), cand, combinedIds, subjectLabel);
            }
            combinedIds.add(cand);
        }
        EffectiveLimitPolicy policy = resolveEffectivePolicyForPlayerId(orgId, playerId, lRule, combinedIds);
        if (policy.allowedCategoryIds != null && !policy.allowedCategoryIds.isEmpty()) {
            for (UUID cid : combinedIds) {
                if (!isExemptFromMaxLimit(lRule, cid) && !policy.allowedCategoryIds.contains(cid)) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            subjectLabel + ": One or more selected categories are not permitted under " + policy.ruleLabel + ".");
                }
            }
        }
        int countedTotal = countCountedCategories(lRule, combinedIds);
        if (!policy.unlimited && policy.maxCategories != null && countedTotal > policy.maxCategories) {
            String msg = subjectLabel + " can register in at most " + policy.maxCategories
                    + " categories under " + policy.ruleLabel + " (" + countedTotal + " counted categories selected"
                    + (maskPrivateInfo ? ")." : " including existing entries).");
            throw new ResponseStatusException(HttpStatus.CONFLICT, msg);
        }
    }

    private void enforcePerCategoryMatrix(
            List<PerCategoryParticipationRuleConfig> rules,
            UUID targetCategoryId,
            Set<UUID> existingCatIds,
            String subjectLabel
    ) {
        for (PerCategoryParticipationRuleConfig rule : rules) {
            if (rule.sourceCategoryId() == null) continue;
            if (existingCatIds.contains(rule.sourceCategoryId()) && !targetCategoryId.equals(rule.sourceCategoryId())) {
                if (rule.restrictedCategoryIds() != null && rule.restrictedCategoryIds().contains(targetCategoryId)) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            subjectLabel + ": Selected category combination is restricted by per-category participation rules.");
                }
                if (!rule.allowUnlimited()) {
                    if (rule.allowedAdditionalCategoryIds() != null && !rule.allowedAdditionalCategoryIds().isEmpty()
                            && !rule.allowedAdditionalCategoryIds().contains(targetCategoryId)) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT,
                                subjectLabel + ": Target category is not permitted alongside an already-selected category.");
                    }
                    if (rule.maxAdditionalCategories() != null && existingCatIds.size() > rule.maxAdditionalCategories()) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT,
                                subjectLabel + ": Exceeds allowed additional categories (" + rule.maxAdditionalCategories() + ") for this event.");
                    }
                }
            }
            if (targetCategoryId.equals(rule.sourceCategoryId()) && !existingCatIds.isEmpty()) {
                for (UUID existingCid : existingCatIds) {
                    if (existingCid.equals(targetCategoryId)) continue;
                    if (rule.restrictedCategoryIds() != null && rule.restrictedCategoryIds().contains(existingCid)) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT,
                                subjectLabel + ": Selected category combination is restricted by per-category participation rules.");
                    }
                    if (!rule.allowUnlimited()
                            && rule.allowedAdditionalCategoryIds() != null && !rule.allowedAdditionalCategoryIds().isEmpty()
                            && !rule.allowedAdditionalCategoryIds().contains(existingCid)) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT,
                                subjectLabel + ": Existing category entry cannot be combined with this category.");
                    }
                }
                if (!rule.allowUnlimited() && rule.maxAdditionalCategories() != null
                        && existingCatIds.size() > rule.maxAdditionalCategories()) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            subjectLabel + ": Exceeds allowed additional categories (" + rule.maxAdditionalCategories() + ") for this event.");
                }
            }
        }
    }

    /**
     * Evaluates unique identity & category limits for CSV import rows against both DB and in-batch rows.
     */
    @Transactional(readOnly = true)
    public UniqueIdentityRuleConfig getEffectiveUniqueRule(UUID orgId, UUID tournamentId) {
        Map<String, Object> t = requireTournament(orgId, tournamentId);
        return parseUniqueRule(asString(t.get("unique_identity_rule_json")), asString(t.get("duplicate_rule")));
    }

    public String computeBatchIdentityHash(UniqueIdentityRuleConfig rule, Map<String, String> normalizedValues) {
        if (!rule.enabled() || "LEGACY".equals(rule.mode()) || rule.attributeKeys() == null || rule.attributeKeys().isEmpty()) {
            return null;
        }
        List<String> parts = new ArrayList<>();
        for (String k : rule.attributeKeys()) {
            String norm = normalizeValueForKey(k, normalizedValues.get(k.toLowerCase(Locale.ROOT)));
            if (norm == null || norm.isBlank()) {
                return null;
            }
            parts.add(k.toLowerCase(Locale.ROOT) + "=" + norm);
        }
        return TokenHashUtil.sha256Hex(String.join("|", parts));
    }

    public List<IdentifiableAttributeOptionDto> listAvailableAttributes(UUID orgId, UUID tournamentId) {
        List<IdentifiableAttributeOptionDto> list = new ArrayList<>();
        list.add(new IdentifiableAttributeOptionDto("email", "Email Address", "PLAYER_STANDARD", false, true));
        list.add(new IdentifiableAttributeOptionDto("phone", "Mobile Number", "PLAYER_STANDARD", false, false));
        list.add(new IdentifiableAttributeOptionDto("full_name", "Player Full Name", "PLAYER_STANDARD", false, true));
        list.add(new IdentifiableAttributeOptionDto("first_name", "First Name", "PLAYER_STANDARD", false, false));
        list.add(new IdentifiableAttributeOptionDto("last_name", "Last Name", "PLAYER_STANDARD", false, false));
        list.add(new IdentifiableAttributeOptionDto("date_of_birth", "Date of Birth", "PLAYER_STANDARD", false, false));
        list.add(new IdentifiableAttributeOptionDto("player_code", "Player Registration / Org ID", "PLAYER_STANDARD", false, false));
        list.add(new IdentifiableAttributeOptionDto("club_name", "Club / Institution", "PLAYER_STANDARD", false, false));
        list.add(new IdentifiableAttributeOptionDto("organization_id", "Organization ID", "TENANT_CONTEXT", false, true));

        Set<String> seen = new HashSet<>(BUILTIN_IDENTITY_ATTRIBUTES);
        for (DynamicRegistrationFormService.FormFieldDto ff : dynamicFormService.listFields(orgId, tournamentId, null, false)) {
            if ("FILE".equalsIgnoreCase(ff.fieldType())) continue;
            String key = ff.fieldKey().toLowerCase(Locale.ROOT);
            if (seen.add(key)) {
                list.add(new IdentifiableAttributeOptionDto(
                        key, ff.label(), "FORM_CUSTOM_FIELD", true, ff.required()
                ));
            }
        }
        return list;
    }

    private List<String> validateConfiguration(
            UUID orgId,
            UUID tournamentId,
            UniqueIdentityRuleConfig uRule,
            CategoryLimitRuleConfig lRule,
            List<IdentifiableAttributeOptionDto> availableAttrs
    ) {
        List<String> errors = new ArrayList<>();
        if (uRule.enabled() && !"LEGACY".equals(uRule.mode())) {
            if (uRule.attributeKeys() == null || uRule.attributeKeys().isEmpty()) {
                errors.add("Select at least one identification attribute.");
            } else if ("SIMPLE".equals(uRule.mode()) && uRule.attributeKeys().size() != 1) {
                errors.add("Simple identification requires exactly 1 attribute.");
            } else if ("COMPOSITE".equals(uRule.mode()) && uRule.attributeKeys().size() < 2) {
                errors.add("Composite identification requires 2 or more distinct attributes.");
            }
            Set<String> validKeys = new HashSet<>();
            for (var a : availableAttrs) validKeys.add(a.key().toLowerCase(Locale.ROOT));
            if (uRule.attributeKeys() != null) {
                Set<String> uniqueKeys = new HashSet<>();
                for (String k : uRule.attributeKeys()) {
                    String low = k == null ? "" : k.trim().toLowerCase(Locale.ROOT);
                    if (low.isEmpty() || !validKeys.contains(low)) {
                        errors.add("Selected attribute '" + k + "' is not available on this tournament's registration form.");
                    } else if (!uniqueKeys.add(low)) {
                        errors.add("Duplicate attribute '" + k + "' selected in composite identification rule.");
                    }
                }
            }
            if (!Set.of("TOURNAMENT", "CATEGORY", "ORGANIZATION").contains(uRule.scope())) {
                errors.add("Unique identification scope must be TOURNAMENT, CATEGORY, or ORGANIZATION.");
            }
        }

        if (lRule.enabled()) {
            if (lRule.maxCategoriesPerPlayer() != null && lRule.maxCategoriesPerPlayer() < 1) {
                errors.add("Maximum categories per player must be at least 1 (or blank for unlimited).");
            }
            if (lRule.groupMaxLimits() != null) {
                for (var e : lRule.groupMaxLimits().entrySet()) {
                    if (e.getValue() != null && e.getValue() < 1) {
                        errors.add("Group limit for " + e.getKey() + " must be at least 1.");
                    }
                }
            }
            if (lRule.restrictedCombinations() != null) {
                for (var rc : lRule.restrictedCombinations()) {
                    if (rc.categoryIdA() != null && rc.categoryIdA().equals(rc.categoryIdB())) {
                        errors.add("Restricted combination cannot pair a category with itself.");
                    }
                }
            }
            if (lRule.perCategoryRules() != null) {
                for (var pr : lRule.perCategoryRules()) {
                    if (pr.sourceCategoryId() != null && pr.restrictedCategoryIds() != null
                            && pr.restrictedCategoryIds().contains(pr.sourceCategoryId())) {
                        errors.add("Per-category participation rule cannot restrict a category against itself.");
                    }
                    if (pr.allowedAdditionalCategoryIds() != null && pr.restrictedCategoryIds() != null) {
                        for (UUID cid : pr.allowedAdditionalCategoryIds()) {
                            if (pr.restrictedCategoryIds().contains(cid)) {
                                errors.add("A category cannot be both allowed and restricted in the same per-category rule.");
                                break;
                            }
                        }
                    }
                }
            }
            if (lRule.segmentOverrides() != null) {
                for (var so : lRule.segmentOverrides()) {
                    if (so.minAge() != null && so.maxAge() != null && so.minAge() > so.maxAge()) {
                        errors.add("Segment rule '" + (so.label() != null ? so.label() : "Override") + "' cannot have Min Age greater than Max Age.");
                    }
                    if (!so.allowUnlimited() && so.maxCategoriesPerPlayer() != null && so.maxCategoriesPerPlayer() < 1) {
                        errors.add("Segment rule max categories must be at least 1 (or Unlimited).");
                    }
                }
            }
        }
        return errors;
    }

    private List<IdentityConflictDto> analyzeUniqueIdentityConflicts(UUID orgId, UUID tournamentId, UniqueIdentityRuleConfig uRule) {
        if (!uRule.enabled() || "LEGACY".equals(uRule.mode()) || uRule.attributeKeys().isEmpty()) {
            return List.of();
        }
        List<Map<String, Object>> activeParticipants = jdbcTemplate.queryForList("""
                SELECT r.id AS registration_id, r.registration_code, r.category_id, rp.player_id,
                       p.full_name, p.email, p.phone, p.gender, p.date_of_birth, p.club_name, p.city, p.player_code, p.custom_attributes_json
                FROM registration_participants rp
                JOIN registrations r ON r.id = rp.registration_id
                JOIN players p ON p.id = rp.player_id
                WHERE r.tournament_id = ? AND r.organization_id = ?
                  AND rp.active_flag = TRUE
                  AND r.status NOT IN ('REJECTED', 'WITHDRAWN', 'CANCELLED')
                """, tournamentId, orgId);

        Map<UUID, List<DynamicRegistrationFormService.SubmittedCustomValueDto>> customByReg =
                dynamicFormService.loadValuesByRegistrationIds(orgId, tournamentId);

        Map<String, List<Map<String, Object>>> seenRowsByBucket = new LinkedHashMap<>();
        List<String> missingLabels = new ArrayList<>();
        List<IdentityConflictDto> conflicts = new ArrayList<>();

        for (Map<String, Object> row : activeParticipants) {
            UUID regId = (UUID) row.get("registration_id");
            UUID catId = (UUID) row.get("category_id");
            String regCode = String.valueOf(row.get("registration_code"));
            String pName = String.valueOf(row.get("full_name"));

            Map<String, String> vals = buildMapFromRow(orgId, row, customByReg.getOrDefault(regId, List.of()));
            ResolvedKey resolved = computeIdentityKey(uRule, vals, pName);
            if (resolved == null) {
                missingLabels.add(pName + " (" + regCode + ")");
                continue;
            }
            String bucketKey = "CATEGORY".equals(uRule.scope())
                    ? catId + "::" + resolved.hash
                    : resolved.hash;
            seenRowsByBucket.computeIfAbsent(bucketKey, k -> new ArrayList<>()).add(row);
        }

        if (!missingLabels.isEmpty() && uRule.mandatoryOnRegistration()) {
            conflicts.add(new IdentityConflictDto(
                    "Missing Mandatory Identifier",
                    missingLabels,
                    "MISSING_FIELD",
                    missingLabels.size() + " existing registration(s) are missing a required identification field (" + buildReadableRuleName(uRule) + ")."
            ));
        }

        for (var entry : seenRowsByBucket.entrySet()) {
            List<Map<String, Object>> group = entry.getValue();
            if (group.size() <= 1) continue;
            Set<UUID> distinctPlayers = new HashSet<>();
            Set<UUID> distinctCats = new HashSet<>();
            List<String> labels = new ArrayList<>();
            for (var r : group) {
                distinctPlayers.add((UUID) r.get("player_id"));
                distinctCats.add((UUID) r.get("category_id"));
                labels.add(r.get("full_name") + " (" + r.get("registration_code") + ")");
            }
            if (distinctPlayers.size() > 1 || distinctCats.size() < group.size()) {
                conflicts.add(new IdentityConflictDto(
                        buildReadableRuleName(uRule),
                        labels,
                        "DUPLICATE_IDENTITY",
                        labels.size() + " existing registrations share the same " + buildReadableRuleName(uRule) + " identity: " + String.join(", ", labels)
                ));
            }
        }
        return conflicts;
    }

    private List<CategoryLimitConflictDto> analyzeCategoryLimitConflicts(UUID orgId, UUID tournamentId, CategoryLimitRuleConfig lRule) {
        if (!lRule.enabled()) {
            return List.of();
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT rp.player_id, p.full_name, c.id AS category_id, c.name AS category_name,
                       c.discipline, c.match_format, c.gender, c.age_group
                FROM registration_participants rp
                JOIN registrations r ON r.id = rp.registration_id
                JOIN tournament_categories c ON c.id = r.category_id
                JOIN players p ON p.id = rp.player_id
                WHERE r.tournament_id = ? AND r.organization_id = ?
                  AND rp.active_flag = TRUE
                  AND r.status NOT IN ('REJECTED', 'WITHDRAWN', 'CANCELLED')
                """, tournamentId, orgId);

        Map<UUID, String> playerNames = new HashMap<>();
        Map<UUID, Map<UUID, String>> catsByPlayer = new LinkedHashMap<>();
        Map<UUID, Map<String, Integer>> groupCountsByPlayer = new HashMap<>();

        for (Map<String, Object> r : rows) {
            UUID pid = (UUID) r.get("player_id");
            UUID cid = (UUID) r.get("category_id");
            playerNames.put(pid, String.valueOf(r.get("full_name")));
            var map = catsByPlayer.computeIfAbsent(pid, k -> new LinkedHashMap<>());
            if (!map.containsKey(cid)) {
                map.put(cid, String.valueOf(r.get("category_name")));
                String grp = classifyCategoryGroup(asString(r.get("discipline")), asString(r.get("match_format")),
                        asString(r.get("gender")), asString(r.get("age_group")));
                groupCountsByPlayer.computeIfAbsent(pid, k -> new HashMap<>()).merge(grp, 1, Integer::sum);
            }
        }

        List<CategoryLimitConflictDto> conflicts = new ArrayList<>();
        for (var entry : catsByPlayer.entrySet()) {
            UUID pid = entry.getKey();
            String name = playerNames.get(pid);
            List<String> catNames = new ArrayList<>(entry.getValue().values());
            EffectiveLimitPolicy policy = resolveEffectivePolicyForPlayerId(orgId, pid, lRule, entry.getValue().keySet());
            if (!policy.unlimited && policy.maxCategories != null && entry.getValue().size() > policy.maxCategories) {
                conflicts.add(new CategoryLimitConflictDto(
                        pid, name, entry.getValue().size(), policy.maxCategories, catNames,
                        name + " is currently in " + entry.getValue().size() + " categories (limit " + policy.maxCategories + " under " + policy.ruleLabel + ")."
                ));
                continue;
            }
            if (lRule.eligibleCategoryIds() != null && !lRule.eligibleCategoryIds().isEmpty()) {
                boolean hasIneligible = entry.getValue().keySet().stream().anyMatch(cid -> !lRule.eligibleCategoryIds().contains(cid));
                if (hasIneligible) {
                    conflicts.add(new CategoryLimitConflictDto(
                            pid, name, entry.getValue().size(),
                            lRule.maxCategoriesPerPlayer() != null ? lRule.maxCategoriesPerPlayer() : entry.getValue().size(),
                            catNames,
                            name + " is registered in a category excluded from eligible categories."
                    ));
                    continue;
                }
            }
            if (lRule.restrictedCombinations() != null) {
                for (var rc : lRule.restrictedCombinations()) {
                    if (rc.categoryIdA() != null && rc.categoryIdB() != null
                            && entry.getValue().containsKey(rc.categoryIdA()) && entry.getValue().containsKey(rc.categoryIdB())) {
                        conflicts.add(new CategoryLimitConflictDto(
                                pid, name, entry.getValue().size(),
                                lRule.maxCategoriesPerPlayer() != null ? lRule.maxCategoriesPerPlayer() : entry.getValue().size(),
                                catNames,
                                name + " has entries in a restricted category combination."
                        ));
                        break;
                    }
                }
            }
            if (lRule.perCategoryRules() != null && !lRule.perCategoryRules().isEmpty()) {
                for (UUID cid : entry.getValue().keySet()) {
                    Set<UUID> others = new LinkedHashSet<>(entry.getValue().keySet());
                    others.remove(cid);
                    try {
                        enforcePerCategoryMatrix(lRule.perCategoryRules(), cid, others, name);
                    } catch (ResponseStatusException rse) {
                        conflicts.add(new CategoryLimitConflictDto(
                                pid, name, entry.getValue().size(),
                                lRule.maxCategoriesPerPlayer() != null ? lRule.maxCategoriesPerPlayer() : entry.getValue().size(),
                                catNames,
                                rse.getReason() != null ? rse.getReason() : (name + " conflicts with per-category rules.")
                        ));
                        break;
                    }
                }
            }
        }
        return conflicts;
    }

    private void rebuildIdentityKeysForActiveRegistrations(UUID orgId, UUID tournamentId, UniqueIdentityRuleConfig uRule) {
        jdbcTemplate.update("UPDATE registration_identity_keys SET active_flag = FALSE WHERE tournament_id = ?", tournamentId);
        List<Map<String, Object>> activeParticipants = jdbcTemplate.queryForList("""
                SELECT r.id AS registration_id, r.category_id, rp.player_id,
                       p.full_name, p.email, p.phone, p.gender, p.date_of_birth, p.club_name, p.city, p.player_code, p.custom_attributes_json
                FROM registration_participants rp
                JOIN registrations r ON r.id = rp.registration_id
                JOIN players p ON p.id = rp.player_id
                WHERE r.tournament_id = ? AND r.organization_id = ?
                  AND rp.active_flag = TRUE
                  AND r.status NOT IN ('REJECTED', 'WITHDRAWN', 'CANCELLED')
                """, tournamentId, orgId);
        Map<UUID, List<DynamicRegistrationFormService.SubmittedCustomValueDto>> customByReg =
                dynamicFormService.loadValuesByRegistrationIds(orgId, tournamentId);

        for (Map<String, Object> row : activeParticipants) {
            UUID regId = (UUID) row.get("registration_id");
            UUID catId = (UUID) row.get("category_id");
            UUID pid = (UUID) row.get("player_id");
            Map<String, String> vals = buildMapFromRow(orgId, row, customByReg.getOrDefault(regId, List.of()));
            ResolvedKey resolved = computeIdentityKey(uRule, vals, String.valueOf(row.get("full_name")));
            if (resolved == null) continue;
            jdbcTemplate.update("""
                    INSERT INTO registration_identity_keys
                        (id, organization_id, tournament_id, category_id, registration_id, player_id, scope_type, rule_mode, identity_key_hash, identity_label, active_flag, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, NOW())
                    ON CONFLICT DO NOTHING
                    """,
                    UUID.randomUUID(), orgId, tournamentId,
                    "CATEGORY".equals(uRule.scope()) ? catId : null,
                    regId, pid, uRule.scope(), uRule.mode(), resolved.hash, resolved.displayLabel
            );
        }
    }

    private void checkExistingRegistrationsWithoutLocks(
            UUID orgId, UUID tournamentId, UUID targetCategoryId, UUID currentRegId, UUID currentPlayerId,
            UniqueIdentityRuleConfig uRule, String targetHash, String conflictMsg
    ) {
        String sql = "ORGANIZATION".equals(uRule.scope())
                ? """
                  SELECT r.id AS registration_id, r.category_id, rp.player_id,
                         p.full_name, p.email, p.phone, p.gender, p.date_of_birth, p.club_name, p.city, p.player_code, p.custom_attributes_json
                  FROM registration_participants rp
                  JOIN registrations r ON r.id = rp.registration_id
                  JOIN players p ON p.id = rp.player_id
                  WHERE r.organization_id = ? AND r.id <> ? AND rp.active_flag = TRUE
                    AND r.status NOT IN ('REJECTED', 'WITHDRAWN', 'CANCELLED')
                  """
                : ("CATEGORY".equals(uRule.scope())
                ? """
                  SELECT r.id AS registration_id, r.category_id, rp.player_id,
                         p.full_name, p.email, p.phone, p.gender, p.date_of_birth, p.club_name, p.city, p.player_code, p.custom_attributes_json
                  FROM registration_participants rp
                  JOIN registrations r ON r.id = rp.registration_id
                  JOIN players p ON p.id = rp.player_id
                  WHERE r.tournament_id = ? AND r.category_id = ? AND r.id <> ? AND rp.active_flag = TRUE
                    AND r.status NOT IN ('REJECTED', 'WITHDRAWN', 'CANCELLED')
                  """
                : """
                  SELECT r.id AS registration_id, r.category_id, rp.player_id,
                         p.full_name, p.email, p.phone, p.gender, p.date_of_birth, p.club_name, p.city, p.player_code, p.custom_attributes_json
                  FROM registration_participants rp
                  JOIN registrations r ON r.id = rp.registration_id
                  JOIN players p ON p.id = rp.player_id
                  WHERE r.tournament_id = ? AND r.id <> ? AND rp.active_flag = TRUE
                    AND r.status NOT IN ('REJECTED', 'WITHDRAWN', 'CANCELLED')
                  """);

        List<Map<String, Object>> rows = "ORGANIZATION".equals(uRule.scope())
                ? jdbcTemplate.queryForList(sql, orgId, currentRegId)
                : ("CATEGORY".equals(uRule.scope())
                ? jdbcTemplate.queryForList(sql, tournamentId, targetCategoryId, currentRegId)
                : jdbcTemplate.queryForList(sql, tournamentId, currentRegId));

        if (rows.isEmpty()) return;
        Map<UUID, List<DynamicRegistrationFormService.SubmittedCustomValueDto>> customByReg =
                dynamicFormService.loadValuesByRegistrationIds(orgId, tournamentId);
        for (Map<String, Object> row : rows) {
            UUID regId = (UUID) row.get("registration_id");
            UUID rowCatId = (UUID) row.get("category_id");
            UUID rowPlayerId = (UUID) row.get("player_id");
            if (currentPlayerId.equals(rowPlayerId) && !targetCategoryId.equals(rowCatId)) {
                continue;
            }
            Map<String, String> vals = buildMapFromRow(orgId, row, customByReg.getOrDefault(regId, List.of()));
            ResolvedKey resolved = computeIdentityKey(uRule, vals, String.valueOf(row.get("full_name")));
            if (resolved != null && targetHash.equals(resolved.hash)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, conflictMsg);
            }
        }
    }

    private Map<String, String> buildNormalizedAttributeMap(
            UUID orgId,
            UUID playerId,
            UUID registrationId,
            List<DynamicRegistrationFormService.CustomValueInput> customValues
    ) {
        var p = playerService.getPlayer(orgId, playerId);
        Map<String, String> map = new HashMap<>();
        putNameParts(map, p.fullName());
        if (p.email() != null) map.put("email", p.email());
        if (p.phone() != null) map.put("phone", p.phone());
        if (p.dateOfBirth() != null) map.put("date_of_birth", p.dateOfBirth().toString());
        if (p.gender() != null) map.put("gender", p.gender());
        if (p.clubName() != null) map.put("club_name", p.clubName());
        if (p.city() != null) map.put("city", p.city());
        if (p.playerCode() != null) map.put("player_code", p.playerCode());
        map.put("organization_id", orgId.toString());

        mergeJsonAttributes(map, p.customAttributesJson());
        if (registrationId != null) {
            List<Map<String, Object>> regVals = jdbcTemplate.queryForList(
                    "SELECT field_key, value_text FROM registration_custom_values WHERE registration_id = ?",
                    registrationId
            );
            for (var rv : regVals) {
                if (rv.get("field_key") != null && rv.get("value_text") != null) {
                    map.put(String.valueOf(rv.get("field_key")).toLowerCase(Locale.ROOT), String.valueOf(rv.get("value_text")));
                }
            }
        }
        if (customValues != null) {
            for (var cv : customValues) {
                if (cv.fieldKey() != null && cv.valueText() != null) {
                    map.put(cv.fieldKey().trim().toLowerCase(Locale.ROOT), cv.valueText());
                }
            }
        }
        return map;
    }

    private Map<String, String> buildMapFromRow(
            UUID orgId,
            Map<String, Object> row,
            List<DynamicRegistrationFormService.SubmittedCustomValueDto> customVals
    ) {
        Map<String, String> map = new HashMap<>();
        putNameParts(map, asString(row.get("full_name")));
        if (row.get("email") != null) map.put("email", String.valueOf(row.get("email")));
        if (row.get("phone") != null) map.put("phone", String.valueOf(row.get("phone")));
        if (row.get("date_of_birth") != null) map.put("date_of_birth", String.valueOf(row.get("date_of_birth")));
        if (row.get("gender") != null) map.put("gender", String.valueOf(row.get("gender")));
        if (row.get("club_name") != null) map.put("club_name", String.valueOf(row.get("club_name")));
        if (row.get("city") != null) map.put("city", String.valueOf(row.get("city")));
        if (row.get("player_code") != null) map.put("player_code", String.valueOf(row.get("player_code")));
        map.put("organization_id", orgId.toString());
        mergeJsonAttributes(map, asString(row.get("custom_attributes_json")));
        for (var cv : customVals) {
            if (cv.fieldKey() != null && cv.valueText() != null) {
                map.put(cv.fieldKey().toLowerCase(Locale.ROOT), cv.valueText());
            }
        }
        return map;
    }

    private void putNameParts(Map<String, String> map, String fullName) {
        if (fullName == null || fullName.isBlank()) return;
        String clean = fullName.trim().replaceAll("\\s+", " ");
        map.put("full_name", clean);
        int idx = clean.indexOf(' ');
        if (idx > 0) {
            map.put("first_name", clean.substring(0, idx));
            map.put("last_name", clean.substring(idx + 1));
        } else {
            map.put("first_name", clean);
            map.put("last_name", "");
        }
    }

    private void mergeJsonAttributes(Map<String, String> map, String json) {
        if (json == null || json.isBlank()) return;
        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> parsed = objectMapper.readValue(json, Map.class);
            for (var e : parsed.entrySet()) {
                if (e.getKey() != null && e.getValue() != null) {
                    map.putIfAbsent(e.getKey().trim().toLowerCase(Locale.ROOT), String.valueOf(e.getValue()));
                }
            }
        } catch (Exception ignored) {
        }
    }

    private record ResolvedKey(String hash, String displayLabel) {}

    private ResolvedKey computeIdentityKey(UniqueIdentityRuleConfig uRule, Map<String, String> values, String subjectLabel) {
        List<String> normalizedParts = new ArrayList<>();
        for (String rawKey : uRule.attributeKeys()) {
            String key = rawKey.trim().toLowerCase(Locale.ROOT);
            String norm = normalizeValueForKey(key, values.get(key));
            if (norm == null || norm.isBlank()) {
                if (uRule.mandatoryOnRegistration()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            subjectLabel + " is missing required Unique Identification field '" + rawKey + "'.");
                }
                return null;
            }
            normalizedParts.add(key + "=" + norm);
        }
        String joined = String.join("|", normalizedParts);
        return new ResolvedKey(TokenHashUtil.sha256Hex(joined), buildReadableRuleName(uRule));
    }

    private String normalizeValueForKey(String key, String raw) {
        if (raw == null) return "";
        String t = raw.trim();
        if (t.isEmpty()) return "";
        if (key.contains("phone") || key.contains("mobile")) {
            return t.replaceAll("[\\s\\-().+]", "").toLowerCase(Locale.ROOT);
        }
        if ("date_of_birth".equals(key)) {
            try {
                return LocalDate.parse(t).toString();
            } catch (Exception ignored) {
                return t.toLowerCase(Locale.ROOT);
            }
        }
        return t.replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    private List<Map<String, Object>> loadPlayerActiveCategories(UUID tournamentId, UUID playerId, UUID excludingRegId) {
        if (excludingRegId != null) {
            return jdbcTemplate.queryForList("""
                    SELECT c.id AS category_id, c.name, c.discipline, c.match_format, c.gender, c.age_group
                    FROM registration_participants rp
                    JOIN registrations r ON r.id = rp.registration_id
                    JOIN tournament_categories c ON c.id = r.category_id
                    WHERE r.tournament_id = ? AND rp.player_id = ? AND rp.active_flag = TRUE
                      AND r.id <> ?
                      AND r.status NOT IN ('REJECTED', 'WITHDRAWN', 'CANCELLED')
                      AND (r.reservation_expires_at IS NULL OR r.reservation_expires_at > NOW())
                    """, tournamentId, playerId, excludingRegId);
        }
        return jdbcTemplate.queryForList("""
                SELECT c.id AS category_id, c.name, c.discipline, c.match_format, c.gender, c.age_group
                FROM registration_participants rp
                JOIN registrations r ON r.id = rp.registration_id
                JOIN tournament_categories c ON c.id = r.category_id
                WHERE r.tournament_id = ? AND rp.player_id = ? AND rp.active_flag = TRUE
                  AND r.status NOT IN ('REJECTED', 'WITHDRAWN', 'CANCELLED')
                  AND (r.reservation_expires_at IS NULL OR r.reservation_expires_at > NOW())
                """, tournamentId, playerId);
    }

    private String classifyCategoryGroup(String discipline, String matchFormat, String gender, String ageGroup) {
        String d = discipline == null ? "" : discipline.trim().toUpperCase(Locale.ROOT);
        String ag = ageGroup == null ? "" : ageGroup.trim().toUpperCase(Locale.ROOT);
        if (ag.contains("WEIGHT") || ag.contains("45") || "WR".equals(d) || "WRD".equals(d) || "WRXD".equals(d) || d.contains("WEIGHT")) {
            return "WEIGHT_RUN";
        }
        return classifyFormatOnly(discipline, matchFormat, gender);
    }

    private String classifyFormatOnly(String discipline, String matchFormat, String gender) {
        String d = discipline == null ? "" : discipline.trim().toUpperCase(Locale.ROOT);
        String fmt = matchFormat == null ? "SINGLES" : matchFormat.trim().toUpperCase(Locale.ROOT);
        String g = gender == null ? "" : gender.trim().toUpperCase(Locale.ROOT);
        if ("DOUBLES".equals(fmt)) {
            if ("XD".equals(d) || "WRXD".equals(d) || "WR_XD".equals(d) || "MIXED".equals(g)) {
                return "MIXED_DOUBLES";
            }
            return "DOUBLES";
        }
        return "SINGLES";
    }

    private String buildReadableRuleName(UniqueIdentityRuleConfig uRule) {
        if (!uRule.enabled() || "LEGACY".equals(uRule.mode())) {
            return uRule.legacyDuplicateRule();
        }
        return String.join(" + ", uRule.attributeKeys()) + " (" + uRule.scope() + ")";
    }

    private String buildSummaryText(
            UniqueIdentityRuleConfig uRule,
            CategoryLimitRuleConfig lRule,
            List<IdentifiableAttributeOptionDto> attrs
    ) {
        Map<String, String> labels = new HashMap<>();
        for (var a : attrs) labels.put(a.key(), a.label());
        String idDesc;
        if (!uRule.enabled() || "LEGACY".equals(uRule.mode())) {
            idDesc = "Duplicate Policy: " + uRule.legacyDuplicateRule();
        } else {
            List<String> nice = uRule.attributeKeys().stream().map(k -> labels.getOrDefault(k, k)).toList();
            idDesc = uRule.mode() + " ID (" + String.join(" + ", nice) + ") scoped per " + uRule.scope().toLowerCase(Locale.ROOT);
        }
        String limitDesc = !lRule.enabled() || lRule.maxCategoriesPerPlayer() == null
                ? "Categories per Player: Unlimited"
                : "Default Max " + lRule.maxCategoriesPerPlayer() + " categories";
        if (lRule.enabled() && lRule.segmentOverrides() != null && !lRule.segmentOverrides().isEmpty()) {
            List<String> segParts = new ArrayList<>();
            for (var so : lRule.segmentOverrides()) {
                String lbl = (so.label() != null && !so.label().isBlank()) ? so.label().trim() : describeSegmentCondition(so);
                String cap = so.allowUnlimited() ? "Unlimited" : ("Max " + (so.maxCategoriesPerPlayer() != null ? so.maxCategoriesPerPlayer() : "Unlimited"));
                segParts.add(lbl + ": " + cap);
            }
            limitDesc = limitDesc + " · Exceptions: " + String.join(" | ", segParts);
        }
        if (lRule.enabled() && lRule.categoryExceptions() != null && !lRule.categoryExceptions().isEmpty()) {
            List<String> catExParts = new ArrayList<>();
            for (var ce : lRule.categoryExceptions()) {
                if (ce == null) continue;
                String lbl = (ce.label() != null && !ce.label().isBlank()) ? ce.label().trim() : "Category Exception";
                List<String> flags = new ArrayList<>();
                if (ce.bypassAgeCriteria()) flags.add("No Age Limit");
                if (ce.exemptFromMaxLimit()) flags.add("Exempt from Cap");
                catExParts.add(lbl + (flags.isEmpty() ? "" : " (" + String.join(", ", flags) + ")"));
            }
            if (!catExParts.isEmpty()) {
                limitDesc = limitDesc + " · Open Rules: " + String.join(" | ", catExParts);
            }
        }
        return idDesc + " · " + limitDesc;
    }

    private String describeSegmentCondition(ParticipationOverrideRuleConfig so) {
        List<String> parts = new ArrayList<>();
        if (so.gender() != null && !"ANY".equalsIgnoreCase(so.gender()) && !so.gender().isBlank()) {
            parts.add(so.gender().trim().toUpperCase(Locale.ROOT));
        }
        if (so.minAge() != null) {
            parts.add("Age " + so.minAge() + "+");
        }
        if (Boolean.TRUE.equals(so.matchVeteranCategory())) {
            parts.add("Veterans");
        }
        return parts.isEmpty() ? "Special Rule" : String.join(" ", parts);
    }

    private record EffectiveLimitPolicy(boolean unlimited, Integer maxCategories, String ruleLabel, List<UUID> allowedCategoryIds) {}

    private EffectiveLimitPolicy resolveEffectivePolicyForPlayerId(
            UUID orgId,
            UUID playerId,
            CategoryLimitRuleConfig lRule,
            Set<UUID> candidateOrActiveCategoryIds
    ) {
        String gender = null;
        LocalDate dob = null;
        Map<String, String> customAttrs = new HashMap<>();
        if (playerId != null) {
            try {
                var p = playerService.getPlayer(orgId, playerId);
                gender = p.gender();
                dob = p.dateOfBirth();
                mergeJsonAttributes(customAttrs, p.customAttributesJson());
            } catch (Exception ignored) {
            }
        }
        return resolveEffectivePolicyForAttributes(lRule, gender, dob, customAttrs, candidateOrActiveCategoryIds);
    }

    private EffectiveLimitPolicy resolveEffectivePolicyForAttributes(
            CategoryLimitRuleConfig lRule,
            String gender,
            LocalDate dob,
            Map<String, String> customAttrs,
            Set<UUID> candidateOrActiveCategoryIds
    ) {
        if (!lRule.enabled()) {
            return new EffectiveLimitPolicy(true, null, "Unlimited Participation", List.of());
        }
        Integer baseMax = lRule.maxCategoriesPerPlayer();
        boolean baseUnlimited = (baseMax == null);
        String bestLabel = baseUnlimited ? "Unlimited Participation" : ("Default Limit (Max " + baseMax + ")");
        Integer bestMax = baseMax;
        boolean bestUnlimited = baseUnlimited;
        List<UUID> bestAllowedCats = List.of();

        if (lRule.segmentOverrides() == null || lRule.segmentOverrides().isEmpty()) {
            return new EffectiveLimitPolicy(bestUnlimited, bestMax, bestLabel, bestAllowedCats);
        }

        String normGender = gender != null ? gender.trim().toUpperCase(Locale.ROOT) : "";
        Integer ageYears = dob != null ? Period.between(dob, LocalDate.now()).getYears() : null;
        boolean hasVetCategory = false;
        if (candidateOrActiveCategoryIds != null && !candidateOrActiveCategoryIds.isEmpty()) {
            for (UUID cid : candidateOrActiveCategoryIds) {
                if (cid == null) continue;
                List<String> discs = jdbcTemplate.queryForList(
                        "SELECT COALESCE(discipline, '') || ' ' || COALESCE(age_group, '') FROM tournament_categories WHERE id = ?",
                        String.class, cid
                );
                if (!discs.isEmpty()) {
                    String tag = discs.get(0).toUpperCase(Locale.ROOT);
                    if (tag.contains("WR") || tag.contains("WEIGHT") || tag.contains("VETERAN") || tag.contains("45")) {
                        hasVetCategory = true;
                        break;
                    }
                }
            }
        }

        List<String> matchedLabels = new ArrayList<>();
        for (ParticipationOverrideRuleConfig ov : lRule.segmentOverrides()) {
            if (ov == null) continue;
            String reqG = ov.gender() != null ? ov.gender().trim().toUpperCase(Locale.ROOT) : "ANY";
            if (!"ANY".equals(reqG) && !reqG.isEmpty() && !reqG.equals(normGender)) {
                continue;
            }
            boolean vetMatch = Boolean.TRUE.equals(ov.matchVeteranCategory())
                    && ((ageYears != null && ageYears > 45) || (ageYears == null && hasVetCategory));
            if (ov.minAge() != null) {
                if (ageYears != null) {
                    if (ageYears < ov.minAge() && !vetMatch) continue;
                } else if (!vetMatch) {
                    continue;
                }
            }
            if (ov.maxAge() != null) {
                if (ageYears == null || ageYears > ov.maxAge()) continue;
            }
            if (ov.customFieldKey() != null && !ov.customFieldKey().isBlank()) {
                String expectedVal = ov.customFieldValue() != null ? ov.customFieldValue().trim().toLowerCase(Locale.ROOT) : "";
                String actualVal = customAttrs.getOrDefault(ov.customFieldKey().trim().toLowerCase(Locale.ROOT), "").trim().toLowerCase(Locale.ROOT);
                if (!expectedVal.equals(actualVal)) continue;
            }

            String ovLabel = (ov.label() != null && !ov.label().isBlank()) ? ov.label().trim() : describeSegmentCondition(ov);
            matchedLabels.add(ovLabel);
            boolean ovUnlimited = ov.allowUnlimited() || ov.maxCategoriesPerPlayer() == null;
            if (ovUnlimited) {
                bestUnlimited = true;
                bestMax = null;
                bestLabel = ovLabel + " (Unlimited)";
                bestAllowedCats = ov.allowedCategoryIds() != null ? ov.allowedCategoryIds() : List.of();
            } else if (!bestUnlimited && (bestMax == null || ov.maxCategoriesPerPlayer() > bestMax)) {
                bestMax = ov.maxCategoriesPerPlayer();
                bestLabel = ovLabel + " (Max " + bestMax + ")";
                bestAllowedCats = ov.allowedCategoryIds() != null ? ov.allowedCategoryIds() : List.of();
            }
        }
        if (matchedLabels.size() > 1 && !bestUnlimited) {
            bestLabel = String.join(" + ", matchedLabels) + " (Max " + bestMax + ")";
        }
        return new EffectiveLimitPolicy(bestUnlimited, bestMax, bestLabel, bestAllowedCats);
    }

    /**
     * Resolves an existing player ID in this tournament/organization using the configured Unique Identification Rule.
     */
    @Transactional(readOnly = true)
    public UUID findPlayerIdByConfiguredIdentity(
            UUID orgId,
            UUID tournamentId,
            String fullName,
            String email,
            String phone,
            String gender,
            LocalDate dob,
            String clubName,
            List<DynamicRegistrationFormService.CustomValueInput> customValues
    ) {
        Map<String, Object> t = requireTournament(orgId, tournamentId);
        UniqueIdentityRuleConfig uRule = parseUniqueRule(asString(t.get("unique_identity_rule_json")), asString(t.get("duplicate_rule")));
        if (!uRule.enabled() || "LEGACY".equals(uRule.mode()) || uRule.attributeKeys() == null || uRule.attributeKeys().isEmpty()) {
            return null;
        }
        Map<String, String> vals = buildSubmittedValueMap(orgId, fullName, email, phone, gender, dob, clubName, customValues);
        List<String> normalizedParts = new ArrayList<>();
        for (String rawKey : uRule.attributeKeys()) {
            String key = rawKey.trim().toLowerCase(Locale.ROOT);
            String norm = normalizeValueForKey(key, vals.get(key));
            if (norm == null || norm.isBlank()) {
                return null;
            }
            normalizedParts.add(key + "=" + norm);
        }
        String hash = TokenHashUtil.sha256Hex(String.join("|", normalizedParts));
        List<UUID> found = "ORGANIZATION".equals(uRule.scope())
                ? jdbcTemplate.queryForList("""
                        SELECT player_id FROM registration_identity_keys
                        WHERE organization_id = ? AND scope_type = 'ORGANIZATION' AND identity_key_hash = ? AND active_flag = TRUE
                        ORDER BY created_at DESC LIMIT 1
                        """, UUID.class, orgId, hash)
                : jdbcTemplate.queryForList("""
                        SELECT player_id FROM registration_identity_keys
                        WHERE tournament_id = ? AND identity_key_hash = ? AND active_flag = TRUE
                        ORDER BY created_at DESC LIMIT 1
                        """, UUID.class, tournamentId, hash);
        return found.isEmpty() ? null : found.get(0);
    }

    /**
     * PII-safe real-time eligibility and rule validation check for registration wizards.
     */
    @Transactional(readOnly = true)
    public EligibilityPreCheckResponse evaluatePublicEligibility(
            UUID orgId,
            UUID tournamentId,
            EligibilityPreCheckRequest req
    ) {
        Map<String, Object> t = requireTournament(orgId, tournamentId);
        UniqueIdentityRuleConfig uRule = parseUniqueRule(asString(t.get("unique_identity_rule_json")), asString(t.get("duplicate_rule")));
        CategoryLimitRuleConfig lRule = parseLimitRule(asString(t.get("category_limit_rule_json")));
        List<IdentifiableAttributeOptionDto> attrs = listAvailableAttributes(orgId, tournamentId);
        Map<String, String> attrLabelMap = new LinkedHashMap<>();
        for (var a : attrs) attrLabelMap.put(a.key(), a.label());

        boolean idRuleActive = uRule.enabled() && !"LEGACY".equals(uRule.mode()) && uRule.attributeKeys() != null && !uRule.attributeKeys().isEmpty();
        List<String> idKeys = idRuleActive ? uRule.attributeKeys() : List.of("email");
        List<String> idLabels = idKeys.stream().map(k -> attrLabelMap.getOrDefault(k, k)).toList();

        Map<String, String> p1Vals = buildSubmittedValueMap(
                orgId, req.fullName(), req.email(), req.phone(), req.gender(), req.dateOfBirth(), req.clubName(), req.customValues()
        );
        boolean identityProvided = idKeys.stream().allMatch(k -> {
            String v = normalizeValueForKey(k.toLowerCase(Locale.ROOT), p1Vals.get(k.toLowerCase(Locale.ROOT)));
            return v != null && !v.isBlank();
        });

        UUID matchedPlayerId = null;
        if (idRuleActive) {
            matchedPlayerId = findPlayerIdByConfiguredIdentity(
                    orgId, tournamentId, req.fullName(), req.email(), req.phone(), req.gender(), req.dateOfBirth(), req.clubName(), req.customValues()
            );
        } else if (req.email() != null && !req.email().isBlank()) {
            List<UUID> byEmail = jdbcTemplate.queryForList(
                    "SELECT id FROM players WHERE organization_id = ? AND LOWER(email) = LOWER(?) LIMIT 1",
                    UUID.class, orgId, req.email().trim()
            );
            if (!byEmail.isEmpty()) matchedPlayerId = byEmail.get(0);
        }

        List<Map<String, Object>> existingCatRows = matchedPlayerId != null
                ? loadPlayerActiveCategories(tournamentId, matchedPlayerId, null)
                : List.of();
        Set<UUID> existingCatIds = new LinkedHashSet<>();
        List<String> existingCatNames = new ArrayList<>();
        for (var row : existingCatRows) {
            UUID cid = (UUID) row.get("category_id");
            if (existingCatIds.add(cid)) {
                existingCatNames.add(String.valueOf(row.get("name")));
            }
        }

        List<UUID> selectedIds = req.selectedCategoryIds() != null
                ? req.selectedCategoryIds().stream().filter(Objects::nonNull).distinct().toList()
                : List.of();

        Set<UUID> combinedIds = new LinkedHashSet<>(existingCatIds);
        combinedIds.addAll(selectedIds);

        String effectiveGender = (req.gender() != null && !req.gender().isBlank())
                ? req.gender()
                : (matchedPlayerId != null ? safePlayerGender(orgId, matchedPlayerId) : null);
        LocalDate effectiveDob = req.dateOfBirth() != null
                ? req.dateOfBirth()
                : (matchedPlayerId != null ? safePlayerDob(orgId, matchedPlayerId) : null);

        EffectiveLimitPolicy policy = resolveEffectivePolicyForAttributes(lRule, effectiveGender, effectiveDob, p1Vals, combinedIds);

        List<EligibilityIssueDto> issues = new ArrayList<>();
        Map<UUID, CategoryService.CategoryDto> catMap = new LinkedHashMap<>();
        for (var c : categoryService.listForTournament(orgId, tournamentId)) catMap.put(c.id(), c);

        // Check duplicate category & single-player eligibility (gender + Veterans age > 45 + matrix + limit)
        for (UUID cid : selectedIds) {
            CategoryService.CategoryDto cat = catMap.get(cid);
            if (cat == null) continue;
            if (existingCatIds.contains(cid)) {
                issues.add(new EligibilityIssueDto(
                        "ERROR", "PLAYER", cid, idKeys.get(0),
                        "Already registered in " + cat.name(),
                        "Entered " + String.join(" + ", idLabels) + " already has an active registration in " + cat.name() + "."
                ));
            }
            if (lRule.enabled() && lRule.eligibleCategoryIds() != null && !lRule.eligibleCategoryIds().isEmpty()
                    && !lRule.eligibleCategoryIds().contains(cid)) {
                issues.add(new EligibilityIssueDto(
                        "ERROR", "PLAYER", cid, null,
                        cat.name() + " excluded by tournament rules",
                        cat.name() + " is not included in the eligible categories configured by the organizer."
                ));
            }
            // Gender & Age eligibility for Player 1
            String gNorm = effectiveGender != null ? effectiveGender.trim().toUpperCase(Locale.ROOT) : "";
            boolean isMixedCat = "DOUBLES".equalsIgnoreCase(cat.matchFormat())
                    && ("XD".equalsIgnoreCase(cat.discipline()) || "WRXD".equalsIgnoreCase(cat.discipline())
                    || cat.name().toLowerCase(Locale.ROOT).contains("mixed"));
            if (!isMixedCat && !gNorm.isEmpty()) {
                if ("MALE".equalsIgnoreCase(cat.gender()) && !"MALE".equals(gNorm)) {
                    issues.add(new EligibilityIssueDto(
                            "ERROR", "PLAYER", cid, "gender",
                            cat.name() + " requires Male player",
                            "Selected category " + cat.name() + " is restricted to Male players."
                    ));
                } else if ("FEMALE".equalsIgnoreCase(cat.gender()) && !"FEMALE".equals(gNorm)) {
                    issues.add(new EligibilityIssueDto(
                            "ERROR", "PLAYER", cid, "gender",
                            cat.name() + " requires Female player",
                            "Selected category " + cat.name() + " is restricted to Female players."
                    ));
                }
            }
            if (!isAgeBypassed(lRule, cid) && isVeteranCategory(cat.ageGroup(), cat.discipline()) && effectiveDob != null) {
                int age = Period.between(effectiveDob, LocalDate.now()).getYears();
                if (age <= 45) {
                    issues.add(new EligibilityIssueDto(
                            "ERROR", "PLAYER", cid, "date_of_birth",
                            "Age requirement not met for " + cat.name(),
                            "Veterans (45+) categories require participant age strictly greater than 45 (entered Date of Birth gives age " + age + ")."
                    ));
                }
            }
            if (!isExemptFromMaxLimit(lRule, cid) && policy.allowedCategoryIds() != null && !policy.allowedCategoryIds().isEmpty()
                    && !policy.allowedCategoryIds().contains(cid)) {
                issues.add(new EligibilityIssueDto(
                        "ERROR", "PLAYER", cid, null,
                        cat.name() + " not allowed under " + policy.ruleLabel(),
                        cat.name() + " is outside the permitted categories for " + policy.ruleLabel() + "."
                ));
            }
        }

        int countedCombined = countCountedCategories(lRule, combinedIds);
        int countedExisting = countCountedCategories(lRule, existingCatIds);
        if (lRule.enabled() && !policy.unlimited() && policy.maxCategories() != null && countedCombined > policy.maxCategories()) {
            int rem = Math.max(0, policy.maxCategories() - countedExisting);
            String existingText = existingCatNames.isEmpty()
                    ? "0 active categories"
                    : countedExisting + " existing (" + String.join(", ", existingCatNames) + ")";
            issues.add(new EligibilityIssueDto(
                    "ERROR", "PLAYER", null, idKeys.get(0),
                    "Category limit exceeded (" + countedCombined + " total vs max " + policy.maxCategories + ")",
                    String.join(" + ", idLabels) + " currently has " + existingText + " and you selected "
                            + selectedIds.size() + " category(s). Under " + policy.ruleLabel() + ", maximum is "
                            + policy.maxCategories + " (" + rem + " new slot(s) remaining)."
            ));
        }

        // Check Per-Category Matrix & Restricted Combinations
        if (lRule.enabled() && selectedIds.size() + existingCatIds.size() > 1) {
            Set<UUID> running = new LinkedHashSet<>(existingCatIds);
            for (UUID cid : selectedIds) {
                CategoryService.CategoryDto cat = catMap.get(cid);
                if (cat == null) continue;
                try {
                    if (lRule.restrictedCombinations() != null) {
                        for (RestrictedCombinationConfig rc : lRule.restrictedCombinations()) {
                            if (rc.categoryIdA() != null && rc.categoryIdB() != null
                                    && ((cid.equals(rc.categoryIdA()) && running.contains(rc.categoryIdB()))
                                    || (cid.equals(rc.categoryIdB()) && running.contains(rc.categoryIdA())))) {
                                String why = rc.reason() != null && !rc.reason().isBlank()
                                        ? rc.reason()
                                        : "Selected categories cannot be combined under tournament rules.";
                                issues.add(new EligibilityIssueDto("ERROR", "PLAYER", cid, null, "Restricted category combination", why));
                            }
                        }
                    }
                    if (lRule.perCategoryRules() != null && !lRule.perCategoryRules().isEmpty()) {
                        enforcePerCategoryMatrix(lRule.perCategoryRules(), cid, running, "Player");
                    }
                } catch (ResponseStatusException rse) {
                    issues.add(new EligibilityIssueDto(
                            "ERROR", "PLAYER", cid, null,
                            "Category combination restricted",
                            rse.getReason() != null ? rse.getReason() : "Selected categories conflict under per-category rules."
                    ));
                }
                running.add(cid);
            }
        }

        // Optional Partner pre-check when partner details are provided
        if (req.partner() != null && !Boolean.TRUE.equals(req.partner().partnerWanted())
                && ((req.partner().email() != null && !req.partner().email().isBlank())
                || (req.partner().customValues() != null && !req.partner().customValues().isEmpty()))) {
            var partner = req.partner();
            Map<String, String> p2Vals = buildSubmittedValueMap(
                    orgId, partner.fullName(), partner.email(), partner.phone(), partner.gender(), partner.dateOfBirth(), req.clubName(), partner.customValues()
            );
            UUID partnerPlayerId = idRuleActive
                    ? findPlayerIdByConfiguredIdentity(orgId, tournamentId, partner.fullName(), partner.email(), partner.phone(), partner.gender(), partner.dateOfBirth(), req.clubName(), partner.customValues())
                    : null;
            if (partnerPlayerId == null && partner.email() != null && !partner.email().isBlank()) {
                List<UUID> p2ByEmail = jdbcTemplate.queryForList(
                        "SELECT id FROM players WHERE organization_id = ? AND LOWER(email) = LOWER(?) LIMIT 1",
                        UUID.class, orgId, partner.email().trim()
                );
                if (!p2ByEmail.isEmpty()) partnerPlayerId = p2ByEmail.get(0);
            }
            List<Map<String, Object>> p2ExistingRows = partnerPlayerId != null
                    ? loadPlayerActiveCategories(tournamentId, partnerPlayerId, null)
                    : List.of();
            Set<UUID> p2ExistingIds = new LinkedHashSet<>();
            List<String> p2ExistingNames = new ArrayList<>();
            for (var r : p2ExistingRows) {
                UUID cid = (UUID) r.get("category_id");
                if (p2ExistingIds.add(cid)) p2ExistingNames.add(String.valueOf(r.get("name")));
            }
            List<UUID> doublesSelectedIds = selectedIds.stream()
                    .filter(cid -> catMap.get(cid) != null && "DOUBLES".equalsIgnoreCase(catMap.get(cid).matchFormat()))
                    .toList();
            Set<UUID> p2Combined = new LinkedHashSet<>(p2ExistingIds);
            p2Combined.addAll(doublesSelectedIds);
            EffectiveLimitPolicy p2Policy = resolveEffectivePolicyForAttributes(lRule, partner.gender(), partner.dateOfBirth(), p2Vals, p2Combined);

            for (UUID dCid : doublesSelectedIds) {
                CategoryService.CategoryDto dCat = catMap.get(dCid);
                if (p2ExistingIds.contains(dCid)) {
                    issues.add(new EligibilityIssueDto(
                            "ERROR", "PARTNER", dCid, idKeys.get(0),
                            "Partner already registered in " + dCat.name(),
                            "Your Doubles partner is already registered in " + dCat.name() + "."
                    ));
                }
                if (!isAgeBypassed(lRule, dCid) && isVeteranCategory(dCat.ageGroup(), dCat.discipline()) && partner.dateOfBirth() != null) {
                    int p2Age = Period.between(partner.dateOfBirth(), LocalDate.now()).getYears();
                    if (p2Age <= 45) {
                        issues.add(new EligibilityIssueDto(
                                "ERROR", "PARTNER", dCid, "date_of_birth",
                                "Partner age requirement not met for " + dCat.name(),
                                "Veterans (45+) categories require Partner age > 45 (entered DOB gives age " + p2Age + ")."
                        ));
                    }
                }
            }
            int p2CountedCombined = countCountedCategories(lRule, p2Combined);
            if (lRule.enabled() && !p2Policy.unlimited() && p2Policy.maxCategories() != null && p2CountedCombined > p2Policy.maxCategories()) {
                issues.add(new EligibilityIssueDto(
                        "ERROR", "PARTNER", null, idKeys.get(0),
                        "Partner exceeds category limit (max " + p2Policy.maxCategories + ")",
                        "Your partner has " + p2ExistingIds.size() + " existing entry(s) (" + String.join(", ", p2ExistingNames)
                                + "). Under " + p2Policy.ruleLabel() + ", maximum is " + p2Policy.maxCategories + "."
                ));
            }
        }

        boolean hasErrors = issues.stream().anyMatch(i -> "ERROR".equalsIgnoreCase(i.severity()));
        Integer remainingSlots = (policy.unlimited() || policy.maxCategories() == null)
                ? null
                : Math.max(0, policy.maxCategories() - existingCatIds.size());
        String banner;
        if (hasErrors) {
            banner = issues.get(0).title() + " — " + issues.get(0).message();
        } else if (policy.unlimited() || policy.maxCategories() == null) {
            banner = policy.ruleLabel() + " active · Currently " + existingCatIds.size() + " registered category(s).";
        } else {
            banner = policy.ruleLabel() + " · Registered: " + existingCatIds.size() + "/" + policy.maxCategories()
                    + " (" + remainingSlots + " slot(s) remaining).";
        }

        return new EligibilityPreCheckResponse(
                !hasErrors,
                idRuleActive,
                idKeys,
                idLabels,
                identityProvided,
                policy.ruleLabel(),
                policy.maxCategories(),
                policy.unlimited(),
                existingCatIds.size(),
                existingCatNames,
                selectedIds.size(),
                remainingSlots,
                issues,
                banner
        );
    }

    private boolean isVeteranCategory(String ageGroup, String discipline) {
        String ag = ageGroup != null ? ageGroup.trim().toUpperCase(Locale.ROOT) : "";
        String disc = discipline != null ? discipline.trim().toUpperCase(Locale.ROOT) : "";
        return ag.contains("WEIGHT") || ag.contains("VETERAN") || ag.contains("45")
                || "WR".equals(disc) || "WRD".equals(disc) || "WRXD".equals(disc);
    }

    private String safePlayerGender(UUID orgId, UUID playerId) {
        try {
            return playerService.getPlayer(orgId, playerId).gender();
        } catch (Exception ex) {
            return null;
        }
    }

    private LocalDate safePlayerDob(UUID orgId, UUID playerId) {
        try {
            return playerService.getPlayer(orgId, playerId).dateOfBirth();
        } catch (Exception ex) {
            return null;
        }
    }

    private Map<String, String> buildSubmittedValueMap(
            UUID orgId,
            String fullName,
            String email,
            String phone,
            String gender,
            LocalDate dob,
            String clubName,
            List<DynamicRegistrationFormService.CustomValueInput> customValues
    ) {
        Map<String, String> map = new HashMap<>();
        putNameParts(map, fullName);
        if (email != null) map.put("email", email);
        if (phone != null) map.put("phone", phone);
        if (dob != null) map.put("date_of_birth", dob.toString());
        if (gender != null) map.put("gender", gender);
        if (clubName != null) map.put("club_name", clubName);
        map.put("organization_id", orgId.toString());
        if (customValues != null) {
            for (var cv : customValues) {
                if (cv != null && cv.fieldKey() != null && cv.valueText() != null) {
                    map.put(cv.fieldKey().trim().toLowerCase(Locale.ROOT), cv.valueText());
                }
            }
        }
        return map;
    }

    private UniqueIdentityRuleConfig parseUniqueRule(String json, String legacyDuplicateRule) {
        if (json == null || json.isBlank()) {
            return UniqueIdentityRuleConfig.legacyDefault(legacyDuplicateRule);
        }
        try {
            return normalizeUniqueRule(objectMapper.readValue(json, UniqueIdentityRuleConfig.class), legacyDuplicateRule);
        } catch (Exception ignored) {
            return UniqueIdentityRuleConfig.legacyDefault(legacyDuplicateRule);
        }
    }

    private CategoryLimitRuleConfig parseLimitRule(String json) {
        if (json == null || json.isBlank()) {
            return CategoryLimitRuleConfig.unlimitedDefault();
        }
        try {
            return normalizeLimitRule(objectMapper.readValue(json, CategoryLimitRuleConfig.class));
        } catch (Exception ignored) {
            return CategoryLimitRuleConfig.unlimitedDefault();
        }
    }

    private UniqueIdentityRuleConfig normalizeUniqueRule(UniqueIdentityRuleConfig raw, String legacyFallback) {
        if (raw == null) return UniqueIdentityRuleConfig.legacyDefault(legacyFallback);
        String mode = raw.mode() == null || raw.mode().isBlank() ? (raw.enabled() ? "SIMPLE" : "LEGACY") : raw.mode().trim().toUpperCase(Locale.ROOT);
        String scope = raw.scope() == null || raw.scope().isBlank() ? "TOURNAMENT" : raw.scope().trim().toUpperCase(Locale.ROOT);
        List<String> keys = raw.attributeKeys() == null ? List.of()
                : raw.attributeKeys().stream().filter(Objects::nonNull).map(s -> s.trim().toLowerCase(Locale.ROOT)).filter(s -> !s.isEmpty()).toList();
        String legacy = raw.legacyDuplicateRule() != null && !raw.legacyDuplicateRule().isBlank()
                ? raw.legacyDuplicateRule().trim().toUpperCase(Locale.ROOT)
                : (legacyFallback != null ? legacyFallback : "PLAYER_CATEGORY");
        return new UniqueIdentityRuleConfig(raw.enabled(), mode, scope, keys, raw.mandatoryOnRegistration(), legacy);
    }

    private CategoryLimitRuleConfig normalizeLimitRule(CategoryLimitRuleConfig raw) {
        if (raw == null) return CategoryLimitRuleConfig.unlimitedDefault();
        String scope = raw.limitScope() == null || raw.limitScope().isBlank() ? "TOURNAMENT" : raw.limitScope().trim().toUpperCase(Locale.ROOT);
        List<PerCategoryParticipationRuleConfig> perCat = raw.perCategoryRules() != null ? raw.perCategoryRules() : List.of();
        List<ParticipationOverrideRuleConfig> segOverrides = raw.segmentOverrides() != null ? raw.segmentOverrides() : List.of();
        List<CategoryExceptionRuleConfig> catExceptions = raw.categoryExceptions() != null ? raw.categoryExceptions() : List.of();
        return new CategoryLimitRuleConfig(
                raw.enabled(),
                raw.maxCategoriesPerPlayer(),
                scope,
                raw.groupMaxLimits() != null ? raw.groupMaxLimits() : Map.of(),
                raw.eligibleCategoryIds() != null ? raw.eligibleCategoryIds() : List.of(),
                raw.restrictedCombinations() != null ? raw.restrictedCombinations() : List.of(),
                perCat,
                segOverrides,
                catExceptions
        );
    }

    private String mapLegacyEquivalent(UniqueIdentityRuleConfig uRule) {
        if (uRule.attributeKeys().contains("email") && uRule.attributeKeys().size() == 1 && "CATEGORY".equals(uRule.scope())) {
            return "EMAIL_CATEGORY";
        }
        return "PLAYER_CATEGORY";
    }

    private String latestResolutionPolicy(UUID tournamentId) {
        List<String> list = jdbcTemplate.queryForList("""
                SELECT resolution_policy FROM tournament_rule_audit_logs
                WHERE tournament_id = ? AND rule_domain = 'UNIQUE_IDENTITY'
                ORDER BY created_at DESC LIMIT 1
                """, String.class, tournamentId);
        return list.isEmpty() ? null : list.get(0);
    }

    private List<RuleAuditLogDto> loadAuditLogs(UUID orgId, UUID tournamentId) {
        return jdbcTemplate.query("""
                SELECT id, rule_domain, action, previous_value_json, new_value_json, conflict_count, resolution_policy, reason, created_at
                FROM tournament_rule_audit_logs
                WHERE organization_id = ? AND tournament_id = ?
                ORDER BY created_at DESC
                LIMIT 30
                """, (rs, idx) -> new RuleAuditLogDto(
                UUID.fromString(rs.getString("id")),
                rs.getString("rule_domain"),
                rs.getString("action"),
                rs.getString("previous_value_json"),
                rs.getString("new_value_json"),
                rs.getInt("conflict_count"),
                rs.getString("resolution_policy"),
                rs.getString("reason"),
                rs.getTimestamp("created_at") != null ? rs.getTimestamp("created_at").toInstant() : Instant.now()
        ), orgId, tournamentId);
    }

    private void recordRuleAudit(
            UUID orgId, UUID tournamentId, UUID actorUserId, String domain, String action,
            String prevJson, String newJson, int conflictCount, String policy, String reason
    ) {
        jdbcTemplate.update("""
                INSERT INTO tournament_rule_audit_logs
                    (id, organization_id, tournament_id, actor_user_id, rule_domain, action, previous_value_json, new_value_json, conflict_count, resolution_policy, reason, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
                """,
                UUID.randomUUID(), orgId, tournamentId, actorUserId, domain, action,
                prevJson, newJson, conflictCount, policy, reason
        );
    }

    private long countActiveRegistrations(UUID tournamentId) {
        Long cnt = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM registrations WHERE tournament_id = ? AND status NOT IN ('REJECTED', 'WITHDRAWN', 'CANCELLED')",
                Long.class, tournamentId
        );
        return cnt != null ? cnt : 0L;
    }

    private Map<String, Object> requireTournament(UUID orgId, UUID tournamentId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                SELECT id, organization_id, name, status, duplicate_rule, unique_identity_rule_json, category_limit_rule_json
                FROM tournaments
                WHERE id = ? AND organization_id = ? AND deleted_at IS NULL
                """, tournamentId, orgId);
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tournament not found in organization.");
        }
        return rows.get(0);
    }

    private String writeJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (JsonProcessingException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid rule configuration payload.");
        }
    }

    private String asString(Object o) {
        return o == null ? null : String.valueOf(o);
    }
}
