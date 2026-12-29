package com.tournamentos.sports;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Public application service for querying configured sports and sport rule presets.
 */
@Service
public class SportService {

    public record ParsedRuleSpec(
            UUID ruleSetId,
            int bestOfGames,
            int pointsToWin,
            int capPoints,
            boolean winByTwo,
            int intervalAtPoints,
            int seededSlots,
            int walkoverGraceMinutes,
            String rulesJson
    ) {}

    private final SportRepository sportRepository;
    private final SportRuleSetRepository ruleSetRepository;
    private final ObjectMapper objectMapper;

    SportService(SportRepository sportRepository, SportRuleSetRepository ruleSetRepository, ObjectMapper objectMapper) {
        this.sportRepository = sportRepository;
        this.ruleSetRepository = ruleSetRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public List<SportSummaryDto> listEnabledSports() {
        return sportRepository.findAllByEnabledTrueOrderByNameAsc().stream()
                .map(s -> new SportSummaryDto(s.getId(), s.getCode(), s.getName(), s.isEnabled()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<SportRuleSetDto> listRuleSets() {
        return ruleSetRepository.findAllByOrderByCodeAsc().stream()
                .map(r -> new SportRuleSetDto(r.getId(), r.getSportId(), r.getCode(), r.getName(), r.getVersion(), r.isSystemRule(), r.getRulesJson()))
                .toList();
    }

    @Transactional(readOnly = true)
    public Optional<SportRuleSetDto> findDefaultBadmintonRuleSet() {
        return ruleSetRepository.findByCode("badminton_bwf_3x21_v1")
                .map(r -> new SportRuleSetDto(r.getId(), r.getSportId(), r.getCode(), r.getName(), r.getVersion(), r.isSystemRule(), r.getRulesJson()));
    }

    @Transactional(readOnly = true)
    public Optional<SportRuleSetDto> findRuleSetById(UUID ruleSetId) {
        if (ruleSetId == null) {
            return Optional.empty();
        }
        return ruleSetRepository.findById(ruleSetId)
                .map(r -> new SportRuleSetDto(r.getId(), r.getSportId(), r.getCode(), r.getName(), r.getVersion(), r.isSystemRule(), r.getRulesJson()));
    }

    @Transactional(readOnly = true)
    public ParsedRuleSpec resolveRuleSpec(UUID preferredRuleSetId) {
        SportRuleSetDto ruleSet = findRuleSetById(preferredRuleSetId)
                .or(this::findDefaultBadmintonRuleSet)
                .orElse(null);

        int bestOfGames = 3;
        int pointsToWin = 21;
        boolean winByTwo = true;
        int capPoints = 30;
        int intervalAtPoints = 11;
        int seededSlots = 4;
        int walkoverGraceMinutes = 15;
        UUID resolvedId = ruleSet != null ? ruleSet.id() : null;

        if (ruleSet != null && ruleSet.rulesJson() != null && !ruleSet.rulesJson().isBlank()) {
            try {
                JsonNode node = objectMapper.readTree(ruleSet.rulesJson());
                if (node.hasNonNull("bestOfGames")) bestOfGames = Math.max(1, node.get("bestOfGames").asInt(bestOfGames));
                if (node.hasNonNull("pointsToWin")) pointsToWin = Math.max(5, node.get("pointsToWin").asInt(pointsToWin));
                if (node.hasNonNull("winByTwo")) winByTwo = node.get("winByTwo").asBoolean(winByTwo);
                if (node.hasNonNull("capPoints")) {
                    capPoints = Math.max(pointsToWin, node.get("capPoints").asInt(pointsToWin == 15 ? 21 : 30));
                } else {
                    capPoints = pointsToWin == 15 ? 21 : 30;
                }
                if (node.hasNonNull("intervalAtPoints")) {
                    intervalAtPoints = Math.max(1, node.get("intervalAtPoints").asInt(pointsToWin == 15 ? 8 : 11));
                } else {
                    intervalAtPoints = pointsToWin == 15 ? 8 : 11;
                }
                if (node.hasNonNull("seededSlots")) seededSlots = Math.max(0, node.get("seededSlots").asInt(seededSlots));
                if (node.hasNonNull("walkoverGraceMinutes")) {
                    walkoverGraceMinutes = Math.max(5, node.get("walkoverGraceMinutes").asInt(walkoverGraceMinutes));
                }
            } catch (Exception ignored) {
                // Fall back to resolved defaults
            }
        }

        String normalizedJson = "{\"bestOfGames\":" + bestOfGames
                + ",\"pointsToWin\":" + pointsToWin
                + ",\"capPoints\":" + capPoints
                + ",\"winByTwo\":" + winByTwo
                + ",\"intervalAtPoints\":" + intervalAtPoints
                + ",\"seededSlots\":" + seededSlots
                + ",\"walkoverGraceMinutes\":" + walkoverGraceMinutes + "}";

        return new ParsedRuleSpec(resolvedId, bestOfGames, pointsToWin, capPoints, winByTwo,
                intervalAtPoints, seededSlots, walkoverGraceMinutes, normalizedJson);
    }

    @Transactional(readOnly = true)
    public Optional<SportSummaryDto> findByCode(String code) {
        return sportRepository.findAllByEnabledTrueOrderByNameAsc().stream()
                .filter(s -> s.getCode().equalsIgnoreCase(code))
                .findFirst()
                .map(s -> new SportSummaryDto(s.getId(), s.getCode(), s.getName(), s.isEnabled()));
    }
}
