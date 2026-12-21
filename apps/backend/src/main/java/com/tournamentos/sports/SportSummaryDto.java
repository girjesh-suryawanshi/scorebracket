package com.tournamentos.sports;

import java.util.UUID;

/**
 * Public DTO representing a supported sport.
 */
public record SportSummaryDto(
        UUID id,
        String code,
        String name,
        boolean enabled
) {
}
