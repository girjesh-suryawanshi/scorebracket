package com.tournamentos.identity;

import com.tournamentos.audit.AuditService;
import com.tournamentos.organizations.OrganizationDto;
import com.tournamentos.organizations.OrganizationService;
import com.tournamentos.permissions.PermissionService;
import com.tournamentos.shared.AuthenticatedPrincipal;
import com.tournamentos.shared.EmailDeliveryService;
import com.tournamentos.shared.SessionAuthenticationResolver;
import com.tournamentos.shared.TokenHashUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AuthService implements SessionAuthenticationResolver {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final Duration SESSION_DURATION = Duration.ofHours(12);
    private static final Duration REMEMBER_ME_DURATION = Duration.ofDays(14);
    private static final Duration MOBILE_SESSION_DURATION = Duration.ofDays(30);
    private static final Duration EMAIL_VERIFY_TTL = Duration.ofHours(24);
    private static final Duration PASSWORD_RESET_TTL = Duration.ofMinutes(30);
    private static final Duration AUTH_RATE_WINDOW = Duration.ofMinutes(15);

    private final UserRepository userRepository;
    private final MembershipRepository membershipRepository;
    private final SessionRepository sessionRepository;
    private final VerificationTokenRepository tokenRepository;
    private final OrganizationService organizationService;
    private final PermissionService permissionService;
    private final AuditService auditService;
    private final PasswordEncoder passwordEncoder;
    private final StringRedisTemplate redisTemplate;
    private final Environment environment;
    private final EmailDeliveryService emailDeliveryService;
    private final int authRateLimit;
    private final Map<String, Deque<Instant>> fallbackRateWindows = new ConcurrentHashMap<>();

    AuthService(
            UserRepository userRepository,
            MembershipRepository membershipRepository,
            SessionRepository sessionRepository,
            VerificationTokenRepository tokenRepository,
            OrganizationService organizationService,
            PermissionService permissionService,
            AuditService auditService,
            PasswordEncoder passwordEncoder,
            StringRedisTemplate redisTemplate,
            Environment environment,
            EmailDeliveryService emailDeliveryService,
            @Value("${tournamentos.auth.rate-limit:10}") int authRateLimit
    ) {
        this.userRepository = userRepository;
        this.membershipRepository = membershipRepository;
        this.sessionRepository = sessionRepository;
        this.tokenRepository = tokenRepository;
        this.organizationService = organizationService;
        this.permissionService = permissionService;
        this.auditService = auditService;
        this.passwordEncoder = passwordEncoder;
        this.redisTemplate = redisTemplate;
        this.environment = environment;
        this.emailDeliveryService = emailDeliveryService;
        this.authRateLimit = authRateLimit;
    }

    public record IssuedAuthSession(
            String rawSessionToken,
            Duration maxAge,
            AuthDtos.AuthMeResponse user,
            String devVerificationToken
    ) {
    }

    @Transactional
    public IssuedAuthSession registerOrganization(
            AuthDtos.RegisterOrganizationRequest req,
            String clientIp,
            String userAgent
    ) {
        enforceRateLimit("register:" + safeKey(clientIp));
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists.");
        }

        Instant now = Instant.now();
        UUID userId = UUID.randomUUID();
        UserEntity user = userRepository.save(new UserEntity(
                userId,
                email,
                passwordEncoder.encode(req.password()),
                req.administratorName().trim(),
                req.phone().trim(),
                now
        ));

        OrganizationDto org = organizationService.createOrganization(
                req.organizationName().trim(),
                req.country().trim(),
                email,
                req.phone().trim(),
                userId
        );

        var ownerRole = permissionService.getSystemRole("ORG_OWNER");
        membershipRepository.save(new MembershipEntity(UUID.randomUUID(), org.id(), userId, ownerRole.id(), now));

        String rawVerifyToken = issueToken(userId, "EMAIL_VERIFY", EMAIL_VERIFY_TTL);
        emailDeliveryService.sendVerificationEmail(email, user.getFullName(), org.name(), rawVerifyToken);
        String rawSessionToken = createSession(userId, org.id(), SESSION_DURATION, clientIp, userAgent);

        auditService.record(org.id(), userId, "USER_REGISTERED_ORGANIZATION", "USER", userId.toString(), null);

        Set<String> perms = permissionService.getPermissionsForRole(ownerRole.id());
        var me = new AuthDtos.AuthMeResponse(
                userId,
                email,
                user.getFullName(),
                false,
                false,
                org,
                ownerRole.code(),
                perms
        );
        return new IssuedAuthSession(rawSessionToken, SESSION_DURATION, me, exposeDevToken(rawVerifyToken));
    }

    @Transactional
    public IssuedAuthSession login(AuthDtos.LoginRequest req, String clientIp, String userAgent) {
        UserEntity user = verifyLoginCredentials(req.email(), req.password(), clientIp, "LOGIN_FAILED");
        ListContext ctx = resolvePrimaryMembership(user.getId());
        Duration ttl = req.rememberMe() ? REMEMBER_ME_DURATION : SESSION_DURATION;
        String rawToken = createSession(user.getId(), ctx.organizationId(), ttl, clientIp, userAgent);
        auditService.record(ctx.organizationId(), user.getId(), "LOGIN_SUCCESS", "SESSION", null, null);
        return new IssuedAuthSession(rawToken, ttl, buildMe(user, ctx), null);
    }

    @Transactional
    public IssuedAuthSession loginMobile(AuthDtos.LoginRequest req, String clientIp, String userAgent) {
        UserEntity user = verifyLoginCredentials(req.email(), req.password(), clientIp, "MOBILE_LOGIN_FAILED");
        ListContext ctx = resolvePrimaryMembership(user.getId());
        Duration ttl = req.rememberMe() ? MOBILE_SESSION_DURATION : REMEMBER_ME_DURATION;
        String rawToken = createSession(user.getId(), ctx.organizationId(), ttl, clientIp, userAgent);
        auditService.record(ctx.organizationId(), user.getId(), "MOBILE_LOGIN_SUCCESS", "SESSION", null, null);
        return new IssuedAuthSession(rawToken, ttl, buildMe(user, ctx), null);
    }

    private UserEntity verifyLoginCredentials(String rawEmail, String rawPassword, String clientIp, String failureAuditAction) {
        String email = rawEmail.trim().toLowerCase(Locale.ROOT);
        enforceRateLimit("login:" + safeKey(clientIp) + ":" + email);

        UserEntity user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password."));

        if (!"ACTIVE".equals(user.getStatus()) || !passwordEncoder.matches(rawPassword, user.getPasswordHash())) {
            auditService.record(null, user.getId(), failureAuditAction, "USER", user.getId().toString(), null);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
        }
        return user;
    }

    @Transactional
    public IssuedAuthSession refreshMobileSession(String rawSessionToken, String clientIp, String userAgent) {
        if (rawSessionToken == null || rawSessionToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Missing session token.");
        }
        Instant now = Instant.now();
        SessionEntity existing = sessionRepository.findByTokenHash(TokenHashUtil.sha256Hex(rawSessionToken.trim()))
                .filter(s -> s.getRevokedAt() == null && s.getExpiresAt().isAfter(now))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session expired or revoked."));

        UserEntity user = userRepository.findById(existing.getUserId())
                .filter(u -> "ACTIVE".equals(u.getStatus()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account is not active."));

        UUID activeOrgId = existing.getActiveOrganizationId();
        ListContext ctx = resolveOrgContext(user.getId(), activeOrgId);
        existing.revoke(now);
        sessionRepository.save(existing);

        Duration ttl = MOBILE_SESSION_DURATION;
        String nextToken = createSession(user.getId(), ctx.organizationId(), ttl, clientIp, userAgent);
        auditService.record(ctx.organizationId(), user.getId(), "MOBILE_SESSION_REFRESHED", "SESSION", existing.getId().toString(), null);
        return new IssuedAuthSession(nextToken, ttl, buildMe(user, ctx), null);
    }

    @Transactional
    public void logout(String rawSessionToken) {
        if (rawSessionToken == null || rawSessionToken.isBlank()) {
            return;
        }
        String hash = TokenHashUtil.sha256Hex(rawSessionToken);
        sessionRepository.findByTokenHash(hash).ifPresent(session -> {
            session.revoke(Instant.now());
            sessionRepository.save(session);
            auditService.record(session.getActiveOrganizationId(), session.getUserId(), "LOGOUT", "SESSION", session.getId().toString(), null);
        });
    }

    @Transactional(readOnly = true)
    public AuthDtos.AuthMeResponse getCurrentUser(AuthenticatedPrincipal principal) {
        UserEntity user = userRepository.findById(principal.userId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session user not found."));
        OrganizationDto org = principal.activeOrganizationId() != null
                ? organizationService.getOrganization(principal.activeOrganizationId())
                : null;
        return new AuthDtos.AuthMeResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getEmailVerifiedAt() != null,
                user.isPlatformAdmin(),
                org,
                principal.roleCode(),
                principal.permissions()
        );
    }

    @Transactional
    public AuthDtos.AuthActionResponse verifyEmail(String rawToken) {
        VerificationTokenEntity token = tokenRepository
                .findByTokenHashAndPurpose(TokenHashUtil.sha256Hex(rawToken), "EMAIL_VERIFY")
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid verification token."));

        Instant now = Instant.now();
        if (token.getUsedAt() != null || token.getExpiresAt().isBefore(now)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Verification token has expired or was already used.");
        }

        UserEntity user = userRepository.findById(token.getUserId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "User not found."));

        token.markUsed(now);
        user.markEmailVerified(now);
        tokenRepository.save(token);
        userRepository.save(user);
        auditService.record(null, user.getId(), "EMAIL_VERIFIED", "USER", user.getId().toString(), null);

        return new AuthDtos.AuthActionResponse("VERIFIED", "Email verified successfully.", null);
    }

    @Transactional
    public AuthDtos.AuthActionResponse resendVerification(String rawEmail, String clientIp) {
        enforceRateLimit("resend:" + safeKey(clientIp));
        String email = rawEmail.trim().toLowerCase(Locale.ROOT);
        String devToken = userRepository.findByEmailIgnoreCase(email)
                .filter(u -> u.getEmailVerifiedAt() == null)
                .map(u -> {
                    String tok = issueToken(u.getId(), "EMAIL_VERIFY", EMAIL_VERIFY_TTL);
                    var ctx = resolvePrimaryMembership(u.getId());
                    String orgName = ctx.organizationId() != null
                            ? organizationService.getOrganization(ctx.organizationId()).name()
                            : "ScoreBracket";
                    emailDeliveryService.sendVerificationEmail(u.getEmail(), u.getFullName(), orgName, tok);
                    return tok;
                })
                .orElse(null);

        return new AuthDtos.AuthActionResponse(
                "SENT",
                "If the account exists and is unverified, a verification link has been issued.",
                exposeDevToken(devToken)
        );
    }

    @Transactional
    public AuthDtos.AuthActionResponse forgotPassword(String rawEmail, String clientIp) {
        enforceRateLimit("forgot:" + safeKey(clientIp));
        String email = rawEmail.trim().toLowerCase(Locale.ROOT);
        String devToken = userRepository.findByEmailIgnoreCase(email)
                .map(u -> {
                    String tok = issueToken(u.getId(), "PASSWORD_RESET", PASSWORD_RESET_TTL);
                    auditService.record(null, u.getId(), "PASSWORD_RESET_REQUESTED", "USER", u.getId().toString(), null);
                    emailDeliveryService.sendPasswordResetEmail(u.getEmail(), u.getFullName(), tok);
                    return tok;
                })
                .orElse(null);

        return new AuthDtos.AuthActionResponse(
                "SENT",
                "If an account matches this email, password reset instructions have been issued.",
                exposeDevToken(devToken)
        );
    }

    @Transactional
    public AuthDtos.AuthActionResponse resetPassword(String rawToken, String newPassword) {
        VerificationTokenEntity token = tokenRepository
                .findByTokenHashAndPurpose(TokenHashUtil.sha256Hex(rawToken), "PASSWORD_RESET")
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid password reset token."));

        Instant now = Instant.now();
        if (token.getUsedAt() != null || token.getExpiresAt().isBefore(now)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password reset token has expired or was already used.");
        }

        UserEntity user = userRepository.findById(token.getUserId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "User not found."));

        token.markUsed(now);
        user.updatePasswordHash(passwordEncoder.encode(newPassword), now);
        tokenRepository.save(token);
        userRepository.save(user);
        sessionRepository.revokeAllActiveByUserId(user.getId(), now);
        auditService.record(null, user.getId(), "PASSWORD_RESET_COMPLETED", "USER", user.getId().toString(), null);

        return new AuthDtos.AuthActionResponse("RESET", "Password updated. Please log in with your new password.", null);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<AuthenticatedPrincipal> resolveSessionToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return Optional.empty();
        }
        String hash = TokenHashUtil.sha256Hex(rawToken);
        return sessionRepository.findByTokenHash(hash)
                .filter(s -> s.getRevokedAt() == null && s.getExpiresAt().isAfter(Instant.now()))
                .flatMap(s -> userRepository.findById(s.getUserId())
                        .filter(u -> "ACTIVE".equals(u.getStatus()))
                        .map(u -> toPrincipal(u, s.getActiveOrganizationId())));
    }

    private AuthenticatedPrincipal toPrincipal(UserEntity user, UUID activeOrgId) {
        if (activeOrgId == null) {
            return new AuthenticatedPrincipal(
                    user.getId(), user.getEmail(), user.getFullName(),
                    null, user.isPlatformAdmin() ? "PLATFORM_SUPER_ADMIN" : "USER",
                    Set.of(), user.isPlatformAdmin()
            );
        }
        return membershipRepository.findByOrganizationIdAndUserIdAndStatus(activeOrgId, user.getId(), "ACTIVE")
                .map(m -> {
                    var role = permissionService.getRoleById(m.getRoleId());
                    var perms = permissionService.getPermissionsForRole(m.getRoleId());
                    return new AuthenticatedPrincipal(
                            user.getId(), user.getEmail(), user.getFullName(),
                            activeOrgId, role.code(), perms, user.isPlatformAdmin()
                    );
                })
                .orElseGet(() -> new AuthenticatedPrincipal(
                        user.getId(), user.getEmail(), user.getFullName(),
                        null, null, Set.of(), user.isPlatformAdmin()
                ));
    }

    private record ListContext(UUID organizationId, String roleCode, Set<String> permissions) {
    }

    private ListContext resolveOrgContext(UUID userId, UUID activeOrgId) {
        if (activeOrgId == null) {
            return resolvePrimaryMembership(userId);
        }
        return membershipRepository.findByOrganizationIdAndUserIdAndStatus(activeOrgId, userId, "ACTIVE")
                .map(m -> {
                    var role = permissionService.getRoleById(m.getRoleId());
                    var perms = permissionService.getPermissionsForRole(m.getRoleId());
                    return new ListContext(activeOrgId, role.code(), perms);
                })
                .orElseGet(() -> resolvePrimaryMembership(userId));
    }

    private ListContext resolvePrimaryMembership(UUID userId) {
        var memberships = membershipRepository.findByUserIdAndStatusOrderByCreatedAtAsc(userId, "ACTIVE");
        if (memberships.isEmpty()) {
            return new ListContext(null, null, Set.of());
        }
        var m = memberships.getFirst();
        var role = permissionService.getRoleById(m.getRoleId());
        var perms = permissionService.getPermissionsForRole(m.getRoleId());
        return new ListContext(m.getOrganizationId(), role.code(), perms);
    }

    private AuthDtos.AuthMeResponse buildMe(UserEntity user, ListContext ctx) {
        OrganizationDto org = ctx.organizationId() != null
                ? organizationService.getOrganization(ctx.organizationId())
                : null;
        return new AuthDtos.AuthMeResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getEmailVerifiedAt() != null,
                user.isPlatformAdmin(),
                org,
                ctx.roleCode(),
                ctx.permissions()
        );
    }

    private String createSession(UUID userId, UUID orgId, Duration ttl, String clientIp, String userAgent) {
        String rawToken = TokenHashUtil.generateOpaqueToken(32);
        Instant now = Instant.now();
        sessionRepository.save(new SessionEntity(
                UUID.randomUUID(),
                userId,
                orgId,
                TokenHashUtil.sha256Hex(rawToken),
                safeKey(clientIp),
                userAgent != null ? userAgent.substring(0, Math.min(userAgent.length(), 500)) : null,
                now.plus(ttl),
                now
        ));
        return rawToken;
    }

    private String issueToken(UUID userId, String purpose, Duration ttl) {
        String rawToken = TokenHashUtil.generateOpaqueToken(32);
        Instant now = Instant.now();
        tokenRepository.save(new VerificationTokenEntity(
                UUID.randomUUID(),
                userId,
                purpose,
                TokenHashUtil.sha256Hex(rawToken),
                now.plus(ttl),
                now
        ));
        log.info("Issued {} token for userId={} (email delivery active when SMTP configured)", purpose, userId);
        return rawToken;
    }

    private String exposeDevToken(String token) {
        if (token != null && environment.acceptsProfiles(Profiles.of("dev", "test"))) {
            return token;
        }
        return null;
    }

    private void enforceRateLimit(String key) {
        try {
            String redisKey = "rate:auth:" + key;
            Long count = redisTemplate.opsForValue().increment(redisKey);
            if (count != null && count == 1L) {
                redisTemplate.expire(redisKey, AUTH_RATE_WINDOW);
            }
            if (count != null && count > authRateLimit) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many authentication attempts. Please try again later.");
            }
            return;
        } catch (ResponseStatusException rse) {
            throw rse;
        } catch (Exception ignored) {
            // Dev fallback when Redis is unavailable
        }

        Instant cutoff = Instant.now().minus(AUTH_RATE_WINDOW);
        Deque<Instant> window = fallbackRateWindows.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (window) {
            while (!window.isEmpty() && window.peekFirst().isBefore(cutoff)) {
                window.pollFirst();
            }
            if (window.size() >= authRateLimit) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many authentication attempts. Please try again later.");
            }
            window.addLast(Instant.now());
        }
    }

    private String safeKey(String raw) {
        return (raw == null || raw.isBlank()) ? "unknown" : raw.trim();
    }
}
