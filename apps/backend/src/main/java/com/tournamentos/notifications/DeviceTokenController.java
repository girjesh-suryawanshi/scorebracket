package com.tournamentos.notifications;

import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/v1/users/me/device-tokens")
@Tag(name = "Mobile Push Devices", description = "Register and manage FCM device push tokens for authenticated mobile clients")
public class DeviceTokenController {

    private final DeviceTokenService deviceTokenService;

    public DeviceTokenController(DeviceTokenService deviceTokenService) {
        this.deviceTokenService = deviceTokenService;
    }

    @GetMapping
    @Operation(summary = "List active registered push notification devices for current user")
    public List<DeviceTokenService.RegisteredDeviceDto> listMyDevices(
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireAuth(principal);
        return deviceTokenService.listActive(principal.userId());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Register or refresh an FCM device push token for current user")
    public DeviceTokenService.RegisteredDeviceDto registerDevice(
            @Valid @RequestBody DeviceTokenService.RegisterDeviceTokenRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireAuth(principal);
        return deviceTokenService.register(principal.userId(), request);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Unregister an FCM device push token on logout")
    public void unregisterDevice(
            @RequestParam("token") String token,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireAuth(principal);
        deviceTokenService.unregister(principal.userId(), token);
    }

    private void requireAuth(AuthenticatedPrincipal principal) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
    }
}
