package com.tournamentos.organizations;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record OnboardingRequestDto(
        @NotBlank @Size(max = 64) String orgType,
        @NotBlank @Size(max = 64) String timezone,
        @NotBlank @Email @Size(max = 180) String contactEmail,
        @NotBlank @Size(max = 32) String contactPhone
) {
}
