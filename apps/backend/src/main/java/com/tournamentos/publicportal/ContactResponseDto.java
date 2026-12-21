package com.tournamentos.publicportal;

import java.time.Instant;
import java.util.UUID;

public record ContactResponseDto(
        UUID inquiryId,
        Instant submittedAt,
        String status
) {
}
