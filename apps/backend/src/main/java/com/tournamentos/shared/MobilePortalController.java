package com.tournamentos.shared;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.Arrays;
import java.util.List;

/**
 * Public mobile client bootstrap configuration and Android Digital Asset Links discovery.
 */
@RestController
@Tag(name = "Mobile Readiness", description = "Public mobile version configuration and Android App Links verification")
public class MobilePortalController {

    private final int minSupportedVersionCode;
    private final int latestVersionCode;
    private final boolean forceUpdate;
    private final String androidPackageName;
    private final String sha256CertFingerprints;
    private final String storeUrl;

    public MobilePortalController(
            @Value("${tournamentos.mobile.min-supported-version-code:1}") int minSupportedVersionCode,
            @Value("${tournamentos.mobile.latest-version-code:1}") int latestVersionCode,
            @Value("${tournamentos.mobile.force-update:false}") boolean forceUpdate,
            @Value("${tournamentos.mobile.android-package-name:com.scorebracket.app}") String androidPackageName,
            @Value("${tournamentos.mobile.android-sha256-cert-fingerprints:}") String sha256CertFingerprints,
            @Value("${tournamentos.mobile.store-url:https://play.google.com/store/apps/details?id=com.scorebracket.app}") String storeUrl
    ) {
        this.minSupportedVersionCode = minSupportedVersionCode;
        this.latestVersionCode = latestVersionCode;
        this.forceUpdate = forceUpdate;
        this.androidPackageName = androidPackageName;
        this.sha256CertFingerprints = sha256CertFingerprints;
        this.storeUrl = storeUrl;
    }

    public record MobileConfigResponse(
            int minSupportedVersionCode,
            int latestVersionCode,
            boolean forceUpdate,
            String androidPackageName,
            String storeUrl
    ) {
    }

    public record AssetLinkTarget(
            String namespace,
            String package_name,
            List<String> sha256_cert_fingerprints
    ) {
    }

    public record AssetLinkStatement(
            List<String> relation,
            AssetLinkTarget target
    ) {
    }

    @GetMapping("/api/v1/public/mobile-config")
    @Operation(summary = "Return minimum supported Android client version and store URL")
    public MobileConfigResponse getMobileConfig() {
        return new MobileConfigResponse(
                minSupportedVersionCode,
                latestVersionCode,
                forceUpdate,
                androidPackageName,
                storeUrl
        );
    }

    @GetMapping(value = "/.well-known/assetlinks.json", produces = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Serve Android Digital Asset Links manifest for App Links deep verification")
    public ResponseEntity<List<AssetLinkStatement>> getAssetLinks() {
        List<String> fingerprints = Arrays.stream((sha256CertFingerprints == null ? "" : sha256CertFingerprints).split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();

        if (fingerprints.isEmpty() || androidPackageName == null || androidPackageName.isBlank()) {
            return ResponseEntity.ok()
                    .cacheControl(CacheControl.maxAge(Duration.ofMinutes(5)).cachePublic())
                    .body(List.of());
        }

        AssetLinkStatement statement = new AssetLinkStatement(
                List.of("delegate_permission/common.handle_all_urls"),
                new AssetLinkTarget("android_app", androidPackageName.trim(), fingerprints)
        );
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofMinutes(15)).cachePublic())
                .body(List.of(statement));
    }
}
