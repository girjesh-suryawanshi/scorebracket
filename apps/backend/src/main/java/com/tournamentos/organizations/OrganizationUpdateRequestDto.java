package com.tournamentos.organizations;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record OrganizationUpdateRequestDto(
        @NotBlank @Size(max = 160) String name,
        @NotBlank @Size(max = 64) String orgType,
        @NotBlank @Size(max = 80) String country,
        @NotBlank @Size(max = 64) String timezone,
        @NotBlank @Pattern(regexp = "en-IN|hi-IN") String defaultLocale,
        @Email @Size(max = 180) String contactEmail,
        @Size(max = 32) String contactPhone,
        @NotBlank @Pattern(regexp = "^#[0-9A-Fa-f]{6}$") String brandColor
) {
}
