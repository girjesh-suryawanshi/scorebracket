package com.tournamentos.publicportal;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ContactRequestDto(
        @NotBlank @Size(max = 120) String fullName,
        @NotBlank @Email @Size(max = 180) String email,
        @Size(max = 160) String organizationName,
        @Size(max = 32) String phone,
        @NotBlank @Size(max = 160) String subject,
        @NotBlank @Size(min = 10, max = 2000) String message
) {
}
