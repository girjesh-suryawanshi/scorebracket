package com.tournamentos.platformadmin;

import com.tournamentos.audit.AuditService;
import com.tournamentos.shared.AuthenticatedPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Dedicated audit interceptor enforcing telemetry and audit capture on /api/v1/admin/** access.
 */
@Component
class PlatformAdminAuditInterceptor implements HandlerInterceptor {

    private static final Logger log = LoggerFactory.getLogger(PlatformAdminAuditInterceptor.class);
    private final AuditService auditService;

    PlatformAdminAuditInterceptor(AuditService auditService) {
        this.auditService = auditService;
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AuthenticatedPrincipal principal && principal.platformAdmin()) {
            log.info("PLATFORM_ADMIN_ACCESS method={} uri={} status={} actor={}",
                    request.getMethod(), request.getRequestURI(), response.getStatus(), principal.email());
            if (!"GET".equalsIgnoreCase(request.getMethod())) {
                auditService.record(
                        null,
                        principal.userId(),
                        "PLATFORM_ADMIN_MUTATION",
                        "ADMIN_API",
                        request.getRequestURI(),
                        "{\"method\":\"" + request.getMethod() + "\",\"status\":" + response.getStatus() + "}"
                );
            }
        }
    }
}

@org.springframework.context.annotation.Configuration
class PlatformAdminWebConfig implements WebMvcConfigurer {

    private final PlatformAdminAuditInterceptor interceptor;

    PlatformAdminWebConfig(PlatformAdminAuditInterceptor interceptor) {
        this.interceptor = interceptor;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(interceptor).addPathPatterns("/api/v1/admin/**");
    }
}
