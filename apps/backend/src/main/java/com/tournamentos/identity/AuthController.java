package com.tournamentos.identity;

import com.tournamentos.shared.AuthenticatedPrincipal;
import com.tournamentos.shared.SessionCookieAuthenticationFilter;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Authentication", description = "Session-cookie authentication and organization registration")
public class AuthController {

    private final AuthService authService;

    @Value("${tournamentos.security.cookie-secure:false}")
    private boolean cookieSecure;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @GetMapping("/csrf")
    @Operation(summary = "Issue CSRF token cookie for SPA clients")
    public Map<String, String> csrf(CsrfToken csrfToken) {
        return Map.of("token", csrfToken.getToken());
    }

    @PostMapping("/register-organization")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Register a new organization and owner account")
    public AuthDtos.AuthMeResponse registerOrganization(
            @Valid @RequestBody AuthDtos.RegisterOrganizationRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        var issued = authService.registerOrganization(request, extractClientIp(httpRequest), httpRequest.getHeader("User-Agent"));
        attachSessionCookie(httpResponse, issued.rawSessionToken(), issued.maxAge());
        if (issued.devVerificationToken() != null) {
            httpResponse.setHeader("X-Dev-Verification-Token", issued.devVerificationToken());
        }
        return issued.user();
    }

    @PostMapping("/login")
    @Operation(summary = "Authenticate with email and password")
    public AuthDtos.AuthMeResponse login(
            @Valid @RequestBody AuthDtos.LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        var issued = authService.login(request, extractClientIp(httpRequest), httpRequest.getHeader("User-Agent"));
        attachSessionCookie(httpResponse, issued.rawSessionToken(), issued.maxAge());
        return issued.user();
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Revoke current session and clear session cookie")
    public void logout(HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        SessionCookieAuthenticationFilter.extractSessionToken(httpRequest).ifPresent(authService::logout);
        clearSessionCookie(httpResponse);
    }

    @PostMapping("/mobile/login")
    @Operation(summary = "Authenticate native mobile client and issue Bearer session token")
    public AuthDtos.MobileAuthResponse mobileLogin(
            @Valid @RequestBody AuthDtos.LoginRequest request,
            HttpServletRequest httpRequest
    ) {
        var issued = authService.loginMobile(request, extractClientIp(httpRequest), httpRequest.getHeader("User-Agent"));
        return new AuthDtos.MobileAuthResponse(
                "Bearer",
                issued.rawSessionToken(),
                issued.rawSessionToken(),
                issued.maxAge().toSeconds(),
                issued.user()
        );
    }

    @PostMapping("/mobile/refresh")
    @Operation(summary = "Rotate an active mobile Bearer session token")
    public AuthDtos.MobileAuthResponse mobileRefresh(
            @RequestBody(required = false) AuthDtos.MobileRefreshRequest request,
            HttpServletRequest httpRequest
    ) {
        String token = SessionCookieAuthenticationFilter.extractBearerToken(httpRequest)
                .orElse(request != null ? request.refreshToken() : null);
        var issued = authService.refreshMobileSession(token, extractClientIp(httpRequest), httpRequest.getHeader("User-Agent"));
        return new AuthDtos.MobileAuthResponse(
                "Bearer",
                issued.rawSessionToken(),
                issued.rawSessionToken(),
                issued.maxAge().toSeconds(),
                issued.user()
        );
    }

    @PostMapping("/mobile/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Revoke current mobile Bearer session token")
    public void mobileLogout(
            @RequestBody(required = false) AuthDtos.MobileRefreshRequest request,
            HttpServletRequest httpRequest
    ) {
        String token = SessionCookieAuthenticationFilter.extractSessionToken(httpRequest)
                .orElse(request != null ? request.refreshToken() : null);
        authService.logout(token);
    }

    @GetMapping("/session")
    @Operation(summary = "Check current browser session state without triggering 401")
    public AuthDtos.SessionCheckResponse session(@AuthenticationPrincipal AuthenticatedPrincipal principal) {
        if (principal == null) {
            return new AuthDtos.SessionCheckResponse(false, null);
        }
        return new AuthDtos.SessionCheckResponse(true, authService.getCurrentUser(principal));
    }

    @GetMapping("/me")
    @Operation(summary = "Get current authenticated user and active organization")
    public AuthDtos.AuthMeResponse me(@AuthenticationPrincipal AuthenticatedPrincipal principal) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Not authenticated.");
        }
        return authService.getCurrentUser(principal);
    }

    @PostMapping("/verify-email")
    @Operation(summary = "Verify user email address with single-use token")
    public AuthDtos.AuthActionResponse verifyEmail(@Valid @RequestBody AuthDtos.VerifyEmailRequest request) {
        return authService.verifyEmail(request.token());
    }

    @PostMapping("/resend-verification")
    @Operation(summary = "Resend email verification token")
    public AuthDtos.AuthActionResponse resendVerification(
            @Valid @RequestBody AuthDtos.ResendVerificationRequest request,
            HttpServletRequest httpRequest
    ) {
        return authService.resendVerification(request.email(), extractClientIp(httpRequest));
    }

    @PostMapping("/forgot-password")
    @Operation(summary = "Request a single-use password reset token")
    public AuthDtos.AuthActionResponse forgotPassword(
            @Valid @RequestBody AuthDtos.ForgotPasswordRequest request,
            HttpServletRequest httpRequest
    ) {
        return authService.forgotPassword(request.email(), extractClientIp(httpRequest));
    }

    @PostMapping("/reset-password")
    @Operation(summary = "Reset password using a valid reset token")
    public AuthDtos.AuthActionResponse resetPassword(@Valid @RequestBody AuthDtos.ResetPasswordRequest request) {
        return authService.resetPassword(request.token(), request.newPassword());
    }

    private void attachSessionCookie(HttpServletResponse response, String token, Duration maxAge) {
        ResponseCookie cookie = ResponseCookie.from(SessionCookieAuthenticationFilter.SESSION_COOKIE_NAME, token)
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite("Lax")
                .path("/")
                .maxAge(maxAge)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private void clearSessionCookie(HttpServletResponse response) {
        ResponseCookie cookie = ResponseCookie.from(SessionCookieAuthenticationFilter.SESSION_COOKIE_NAME, "")
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite("Lax")
                .path("/")
                .maxAge(0)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private String extractClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        return (forwarded != null && !forwarded.isBlank())
                ? forwarded.split(",")[0].trim()
                : request.getRemoteAddr();
    }
}
