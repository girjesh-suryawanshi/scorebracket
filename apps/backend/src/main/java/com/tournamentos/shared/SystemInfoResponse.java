package com.tournamentos.shared;

import java.time.Instant;
import java.util.List;

/**
 * Public non-sensitive system foundation metadata DTO.
 */
public record SystemInfoResponse(
        String application,
        String apiVersion,
        List<String> activeProfiles,
        String databaseStatus,
        String redisStatus,
        Instant serverTimeUtc
) {
}
