package com.tournamentos.notifications;

import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/notifications")
@Tag(name = "Notifications", description = "In-app organization notifications and read acknowledgments")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    public record NotificationFeedDto(long unreadCount, List<NotificationService.NotificationDto> items) {
    }

    @GetMapping
    @Operation(summary = "List in-app notifications for the current user in the active organization")
    public NotificationFeedDto listNotifications(
            @PathVariable UUID orgId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return new NotificationFeedDto(
                notificationService.countUnread(orgId, principal.userId()),
                notificationService.listForUser(orgId, principal.userId())
        );
    }

    @PostMapping("/{notificationId}/read")
    @Operation(summary = "Mark one notification as read")
    public NotificationService.NotificationDto markRead(
            @PathVariable UUID orgId,
            @PathVariable UUID notificationId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return notificationService.markRead(orgId, principal.userId(), notificationId);
    }

    @PostMapping("/read-all")
    @Operation(summary = "Mark all visible notifications in the organization as read")
    public Map<String, Long> markAllRead(
            @PathVariable UUID orgId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return Map.of("updated", notificationService.markAllRead(orgId, principal.userId()));
    }

    private void requireTenantMembership(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied for organization.");
        }
    }
}
