package com.tournamentos.shared;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

/**
 * Deny-by-default security configuration with HttpOnly session cookies and SPA CSRF support.
 */
@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    @Value("${tournamentos.cors.allowed-origins:http://localhost:4200}")
    private String allowedOrigins;

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            SessionCookieAuthenticationFilter sessionFilter
    ) throws Exception {
        CsrfTokenRequestAttributeHandler csrfHandler = new CsrfTokenRequestAttributeHandler();
        csrfHandler.setCsrfRequestAttributeName(null);
        RequestMatcher csrfIgnoredPaths = new OrRequestMatcher(
                new AntPathRequestMatcher("/api/v1/public/**"),
                new AntPathRequestMatcher("/api/v1/webhooks/**"),
                new AntPathRequestMatcher("/ws/**"),
                new AntPathRequestMatcher("/api/v1/auth/login"),
                new AntPathRequestMatcher("/api/v1/auth/register-organization"),
                new AntPathRequestMatcher("/api/v1/auth/verify-email"),
                new AntPathRequestMatcher("/api/v1/auth/resend-verification"),
                new AntPathRequestMatcher("/api/v1/auth/forgot-password"),
                new AntPathRequestMatcher("/api/v1/auth/reset-password"),
                new AntPathRequestMatcher("/api/v1/auth/mobile/**"),
                new AntPathRequestMatcher("/actuator/**")
        );
        RequestMatcher csrfRequiredMatcher = request -> {
            if (!CsrfFilter.DEFAULT_CSRF_MATCHER.matches(request) || csrfIgnoredPaths.matches(request)) {
                return false;
            }
            // Native mobile Bearer requests (without browser session cookie) do not use cookie-based CSRF
            boolean hasBearer = SessionCookieAuthenticationFilter.extractBearerToken(request).isPresent();
            boolean hasSessionCookie = SessionCookieAuthenticationFilter.extractCookieSessionToken(request).isPresent();
            return !(hasBearer && !hasSessionCookie);
        };

        http
                .cors(Customizer.withDefaults())
                .csrf(csrf -> csrf
                        .csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
                        .csrfTokenRequestHandler(csrfHandler)
                        .requireCsrfProtectionMatcher(csrfRequiredMatcher)
                )
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED))
                        .accessDeniedHandler((req, res, accessDeniedEx) -> {
                            res.setStatus(HttpServletResponse.SC_FORBIDDEN);
                            res.setContentType("application/json");
                            res.getWriter().write("{\"status\":403,\"title\":\"Forbidden\",\"detail\":\"Insufficient privileges for this resource.\"}");
                        })
                )
                .headers(headers -> headers
                        .contentTypeOptions(Customizer.withDefaults())
                        .frameOptions(frame -> frame.sameOrigin())
                        .referrerPolicy(ref -> ref.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
                        .contentSecurityPolicy(csp -> csp.policyDirectives(
                                "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ws: wss:; frame-ancestors 'self'; object-src 'none'; base-uri 'self'"
                        ))
                        .permissionsPolicyHeader(pp -> pp.policy("camera=(), microphone=(), geolocation=()"))
                )
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(
                                "/error",
                                "/actuator/health",
                                "/actuator/health/**",
                                "/actuator/info",
                                "/v3/api-docs/**",
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/api/v1/system/**",
                                "/api/v1/public/**",
                                "/api/v1/webhooks/**",
                                "/.well-known/**",
                                "/ws/**",
                                "/api/v1/subscriptions/plans",
                                "/api/v1/auth/register-organization",
                                "/api/v1/auth/login",
                                "/api/v1/auth/mobile/login",
                                "/api/v1/auth/mobile/refresh",
                                "/api/v1/auth/mobile/logout",
                                "/api/v1/auth/verify-email",
                                "/api/v1/auth/resend-verification",
                                "/api/v1/auth/forgot-password",
                                "/api/v1/auth/reset-password",
                                "/api/v1/auth/session",
                                "/api/v1/auth/csrf"
                        ).permitAll()
                        .requestMatchers("/api/v1/admin/**").hasRole("PLATFORM_SUPER_ADMIN")
                        .anyRequest().authenticated()
                )
                .addFilterBefore(sessionFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        List<String> origins = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
        config.setAllowedOrigins(origins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
