package com.tournamentos.sports;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Public endpoint listing enabled sports (Badminton in v1).
 */
@RestController
@RequestMapping("/api/v1/public/sports")
@Tag(name = "Sports", description = "Supported sports registry")
public class PublicSportsController {

    private final SportService sportService;

    public PublicSportsController(SportService sportService) {
        this.sportService = sportService;
    }

    @GetMapping
    @Operation(summary = "List enabled sports")
    public List<SportSummaryDto> listSports() {
        return sportService.listEnabledSports();
    }

    @GetMapping("/rule-sets")
    @Operation(summary = "List available sport rule presets (BWF standard & club formats)")
    public List<SportRuleSetDto> listRuleSets() {
        return sportService.listRuleSets();
    }
}
