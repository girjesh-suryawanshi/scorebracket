package com.tournamentos.shared;

import java.util.Optional;

/**
 * Resolves an opaque session cookie token into an AuthenticatedPrincipal.
 */
public interface SessionAuthenticationResolver {
    Optional<AuthenticatedPrincipal> resolveSessionToken(String rawToken);
}
