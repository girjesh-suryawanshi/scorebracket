package com.tournamentos.identity;

import com.tournamentos.organizations.OrganizationDto;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.Set;
import java.util.UUID;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record RegisterOrganizationRequest(
            @NotBlank @Size(max = 160) String organizationName,
            @NotBlank @Size(max = 120) String administratorName,
            @NotBlank @Email @Size(max = 180) String email,
            @NotBlank @Size(min = 8, max = 128)
            @Pattern(regexp = "^(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}$",
                    message = "Password must be at least 8 characters and include a number and symbol.")
            String password,
            @NotBlank @Size(max = 80) String country,
            @NotBlank @Size(max = 32) String phone,
            @AssertTrue(message = "You must agree to the Terms of Service and Privacy Policy.")
            boolean acceptTerms
    ) {
    }

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password,
            boolean rememberMe
    ) {
    }

    public record VerifyEmailRequest(@NotBlank String token) {
    }

    public record ResendVerificationRequest(@NotBlank @Email String email) {
    }

    public record ForgotPasswordRequest(@NotBlank @Email String email) {
    }

    public record ResetPasswordRequest(
            @NotBlank String token,
            @NotBlank @Size(min = 8, max = 128)
            @Pattern(regexp = "^(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}$",
                    message = "Password must be at least 8 characters and include a number and symbol.")
            String newPassword
    ) {
    }

    public record AuthMeResponse(
            UUID userId,
            String email,
            String fullName,
            boolean emailVerified,
            boolean platformAdmin,
            OrganizationDto activeOrganization,
            String roleCode,
            Set<String> permissions
    ) {
    }

    public record AuthActionResponse(
            String status,
            String message,
            String devToken
    ) {
    }

    public record SessionCheckResponse(
            boolean authenticated,
            AuthMeResponse user
    ) {
    }

    public record MobileRefreshRequest(String refreshToken) {
    }

    public record MobileAuthResponse(
            String tokenType,
            String accessToken,
            String refreshToken,
            long expiresInSeconds,
            AuthMeResponse user
    ) {
    }
}
