package com.tournamentos.notifications;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class DeviceTokenService {

    private static final Set<String> SUPPORTED_PLATFORMS = Set.of("ANDROID", "IOS", "WEB");
    private final DeviceTokenRepository repository;

    DeviceTokenService(DeviceTokenRepository repository) {
        this.repository = repository;
    }

    public record RegisterDeviceTokenRequest(
            @NotBlank @Size(max = 512) String token,
            @Size(max = 24) String platform,
            @Size(max = 32) String appVersion
    ) {
    }

    public record RegisteredDeviceDto(
            UUID id,
            String platform,
            String appVersion,
            String maskedToken,
            boolean active,
            Instant lastSeenAt
    ) {
    }

    @Transactional
    public RegisteredDeviceDto register(UUID userId, RegisterDeviceTokenRequest req) {
        String cleanToken = req.token().trim();
        if (cleanToken.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Device token must not be blank.");
        }
        String platform = (req.platform() == null || req.platform().isBlank())
                ? "ANDROID"
                : req.platform().trim().toUpperCase(Locale.ROOT);
        if (!SUPPORTED_PLATFORMS.contains(platform)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported mobile platform: " + platform);
        }
        String appVersion = (req.appVersion() != null && !req.appVersion().isBlank()) ? req.appVersion().trim() : null;
        Instant now = Instant.now();

        DeviceTokenEntity entity = repository.findByDeviceToken(cleanToken)
                .map(existing -> {
                    existing.reassignAndActivate(userId, platform, appVersion, now);
                    return existing;
                })
                .orElseGet(() -> new DeviceTokenEntity(UUID.randomUUID(), userId, cleanToken, platform, appVersion, now));

        return toDto(repository.save(entity));
    }

    @Transactional
    public void unregister(UUID userId, String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return;
        }
        repository.findByDeviceToken(rawToken.trim())
                .filter(e -> e.getUserId().equals(userId))
                .ifPresent(e -> {
                    e.deactivate(Instant.now());
                    repository.save(e);
                });
    }

    @Transactional(readOnly = true)
    public List<RegisteredDeviceDto> listActive(UUID userId) {
        return repository.findByUserIdAndActiveTrueOrderByLastSeenAtDesc(userId).stream()
                .map(this::toDto)
                .toList();
    }

    private RegisteredDeviceDto toDto(DeviceTokenEntity entity) {
        String tok = entity.getDeviceToken();
        String masked = tok.length() > 8 ? "***" + tok.substring(tok.length() - 6) : "***";
        return new RegisteredDeviceDto(
                entity.getId(),
                entity.getPlatform(),
                entity.getAppVersion(),
                masked,
                entity.isActive(),
                entity.getLastSeenAt()
        );
    }
}
