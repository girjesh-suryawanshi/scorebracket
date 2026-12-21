package com.tournamentos.shared;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * Resolves HttpOnly TOS_SESSION cookie into Spring SecurityContextHolder.
 */
@Component
public class SessionCookieAuthenticationFilter extends OncePerRequestFilter {

    public static final String SESSION_COOKIE_NAME = "TOS_SESSION";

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

    public static java.util.Optional<String> extractSessionToken(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return java.util.Optional.empty();
        }
        return Arrays.stream(cookies)
                .filter(c -> SESSION_COOKIE_NAME.equals(c.getName()))
                .map(Cookie::getValue)
                .filter(v -> v != null && !v.isBlank())
                .findFirst();
    }
}
