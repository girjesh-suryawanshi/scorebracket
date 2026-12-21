package com.tournamentos.sports;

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

    private final SportRepository sportRepository;
    private final SportRuleSetRepository ruleSetRepository;

    SportService(SportRepository sportRepository, SportRuleSetRepository ruleSetRepository) {
        this.sportRepository = sportRepository;
        this.ruleSetRepository = ruleSetRepository;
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
    public Optional<SportSummaryDto> findByCode(String code) {
        return sportRepository.findAllByEnabledTrueOrderByNameAsc().stream()
                .filter(s -> s.getCode().equalsIgnoreCase(code))
                .findFirst()
                .map(s -> new SportSummaryDto(s.getId(), s.getCode(), s.getName(), s.isEnabled()));
    }
}
