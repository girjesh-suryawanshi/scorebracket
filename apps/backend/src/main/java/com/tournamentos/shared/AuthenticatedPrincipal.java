package com.tournamentos.shared;

import java.util.Set;
import java.util.UUID;

/**
 * Immutable authenticated user & tenant principal resolved from a server-backed session.
 */
public record AuthenticatedPrincipal(
        UUID userId,
        String email,
        String fullName,
        UUID activeOrganizationId,
        String roleCode,
        Set<String> permissions,
        boolean platformAdmin
) {
    public boolean hasPermission(String permissionCode) {
        return platformAdmin || permissions.contains(permissionCode);
    }
}
