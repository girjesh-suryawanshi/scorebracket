package com.tournamentos.organizations;

import java.time.Instant;
import java.util.UUID;

public record OrganizationDto(
        UUID id,
        String name,
        String slug,
        String orgType,
        String country,
        String timezone,
        String defaultLocale,
        String brandColor,
        String contactEmail,
        String contactPhone,
        UUID logoAssetId,
        Instant onboardingCompletedAt,
        String status
) {
}
