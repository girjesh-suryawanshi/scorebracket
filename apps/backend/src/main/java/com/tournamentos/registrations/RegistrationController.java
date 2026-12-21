package com.tournamentos.registrations;

import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/registrations")
@Tag(name = "Registrations", description = "Tournament entries, capacity locking, doubles pairs, waitlist & check-ins")
public class RegistrationController {

    private final RegistrationService registrationService;

    public RegistrationController(RegistrationService registrationService) {
        this.registrationService = registrationService;
    }

    @GetMapping
    @Operation(summary = "List registrations for a tournament")
    public List<RegistrationService.RegistrationDto> listRegistrations(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "categoryId", required = false) UUID categoryId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return registrationService.listForTournament(orgId, tournamentId, status, categoryId);
    }

    @GetMapping("/{registrationId}")
    @Operation(summary = "Get registration detail")
    public RegistrationService.RegistrationDto getRegistration(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID registrationId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return registrationService.getRegistration(orgId, tournamentId, registrationId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create single or doubles registration with transactional capacity lock")
    public RegistrationService.RegistrationDto createRegistration(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @Valid @RequestBody RegistrationService.CreateRegistrationRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return registrationService.register(orgId, tournamentId, principal.userId(), request);
    }

    @PostMapping("/{registrationId}/approve")
    @Operation(summary = "Approve registration and eligibility verification")
    public RegistrationService.RegistrationDto approveRegistration(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID registrationId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return registrationService.approve(orgId, tournamentId, registrationId, principal.userId());
    }

    @PostMapping("/{registrationId}/reject")
    @Operation(summary = "Reject registration and free slot")
    public RegistrationService.RegistrationDto rejectRegistration(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID registrationId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return registrationService.reject(orgId, tournamentId, registrationId, principal.userId());
    }

    @PostMapping("/{registrationId}/withdraw")
    @Operation(summary = "Withdraw registration and auto-promote next FIFO waitlist entry")
    public RegistrationService.RegistrationDto withdrawRegistration(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID registrationId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return registrationService.withdraw(orgId, tournamentId, registrationId, principal.userId());
    }

    @PostMapping("/{registrationId}/confirm-partner")
    @Operation(summary = "Confirm doubles/mixed partner partnership")
    public RegistrationService.RegistrationDto confirmPartner(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID registrationId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return registrationService.confirmPartner(orgId, tournamentId, registrationId, principal.userId());
    }

    @PostMapping("/{registrationId}/check-in")
    @Operation(summary = "Check in approved registration at venue desk")
    public RegistrationService.RegistrationDto checkInRegistration(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID registrationId,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return registrationService.checkIn(orgId, tournamentId, registrationId, principal.userId(),
                body != null ? body.get("notes") : null);
    }

    private void requireTenantMembership(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied for organization.");
        }
    }

    private void requirePermission(AuthenticatedPrincipal principal, UUID orgId, String permission) {
        requireTenantMembership(principal, orgId);
        if (!principal.hasPermission(permission)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing permission: " + permission);
        }
    }
}
