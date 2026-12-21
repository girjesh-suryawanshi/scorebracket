package com.tournamentos.organizations;

import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations")
@Tag(name = "Organizations", description = "Organization profile, onboarding, and branding")
public class OrganizationController {

    private final OrganizationService organizationService;

    public OrganizationController(OrganizationService organizationService) {
        this.organizationService = organizationService;
    }

    @GetMapping("/{orgId}")
    @Operation(summary = "Get active organization details")
    public OrganizationDto getOrganization(
            @PathVariable UUID orgId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return organizationService.getOrganization(orgId);
    }

    @PatchMapping("/{orgId}")
    @Operation(summary = "Update organization profile, timezone, locale, and branding")
    public OrganizationDto updateOrganization(
            @PathVariable UUID orgId,
            @Valid @RequestBody OrganizationUpdateRequestDto request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantPermission(principal, orgId, "org.settings.manage");
        return organizationService.updateSettings(orgId, principal.userId(), request);
    }

    @PostMapping("/{orgId}/onboarding")
    @Operation(summary = "Complete organization onboarding")
    public OrganizationDto completeOnboarding(
            @PathVariable UUID orgId,
            @Valid @RequestBody OnboardingRequestDto request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantPermission(principal, orgId, "org.settings.manage");
        return organizationService.completeOnboarding(orgId, principal.userId(), request);
    }

    @PostMapping(value = "/{orgId}/logo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload organization logo")
    public OrganizationDto uploadLogo(
            @PathVariable UUID orgId,
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) throws IOException {
        requireTenantPermission(principal, orgId, "org.settings.manage");
        return organizationService.uploadLogo(
                orgId,
                principal.userId(),
                file.getOriginalFilename(),
                file.getContentType(),
                file.getBytes()
        );
    }

    @GetMapping("/{orgId}/logo")
    @Operation(summary = "Fetch organization logo")
    public ResponseEntity<byte[]> getLogo(
            @PathVariable UUID orgId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        var logo = organizationService.loadLogo(orgId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_TYPE, logo.mimeType())
                .body(logo.bytes());
    }

    private void requireTenantMembership(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied for organization.");
        }
    }

    private void requireTenantPermission(AuthenticatedPrincipal principal, UUID orgId, String permission) {
        requireTenantMembership(principal, orgId);
        if (!principal.hasPermission(permission)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing permission: " + permission);
        }
    }
}
