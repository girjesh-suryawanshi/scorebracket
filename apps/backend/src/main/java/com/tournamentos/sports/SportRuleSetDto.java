package com.tournamentos.sports;

import java.util.UUID;

public record SportRuleSetDto(
        UUID id,
        UUID sportId,
        String code,
        String name,
        int version,
        boolean systemRule,
        String rulesJson
) {
}
