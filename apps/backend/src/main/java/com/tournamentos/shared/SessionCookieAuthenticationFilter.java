package com.tournamentos.shared;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;

/**
 * Resolves Authorization Bearer tokens or HttpOnly TOS_SESSION cookies into Spring SecurityContextHolder.
 */
@Component
public class SessionCookieAuthenticationFilter extends OncePerRequestFilter {

    public static final String SESSION_COOKIE_NAME = "TOS_SESSION";
    private static final String BEARER_PREFIX = "Bearer ";

    private final ObjectProvider<SessionAuthenticationResolver> resolverProvider;

    public SessionCookieAuthenticationFilter(ObjectProvider<SessionAuthenticationResolver> resolverProvider) {
        this.resolverProvider = resolverProvider;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        if (SecurityContextHolder.getContext().getAuthentication() == null) {
            extractSessionToken(request).ifPresent(rawToken -> {
                SessionAuthenticationResolver resolver = resolverProvider.getIfAvailable();
                if (resolver != null) {
                    resolver.resolveSessionToken(rawToken).ifPresent(principal -> {
                        List<SimpleGrantedAuthority> authorities = new ArrayList<>();
                        if (principal.roleCode() != null) {
                            authorities.add(new SimpleGrantedAuthority("ROLE_" + principal.roleCode()));
                        }
                        if (principal.platformAdmin()) {
                            authorities.add(new SimpleGrantedAuthority("ROLE_PLATFORM_SUPER_ADMIN"));
                        }
                        principal.permissions().forEach(p -> authorities.add(new SimpleGrantedAuthority(p)));

                        var auth = new UsernamePasswordAuthenticationToken(principal, null, authorities);
                        SecurityContextHolder.getContext().setAuthentication(auth);
                    });
                }
            });
        }
        filterChain.doFilter(request, response);
    }

    public static Optional<String> extractBearerToken(HttpServletRequest request) {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header == null || header.length() <= BEARER_PREFIX.length()) {
            return Optional.empty();
        }
        if (!header.regionMatches(true, 0, BEARER_PREFIX, 0, BEARER_PREFIX.length())) {
            return Optional.empty();
        }
        String token = header.substring(BEARER_PREFIX.length()).trim();
        return token.isEmpty() ? Optional.empty() : Optional.of(token);
    }

    public static Optional<String> extractCookieSessionToken(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return Optional.empty();
        }
        return Arrays.stream(cookies)
                .filter(c -> SESSION_COOKIE_NAME.equals(c.getName()))
                .map(Cookie::getValue)
                .filter(v -> v != null && !v.isBlank())
                .findFirst();
    }

    public static Optional<String> extractSessionToken(HttpServletRequest request) {
        return extractBearerToken(request).or(() -> extractCookieSessionToken(request));
    }
}
