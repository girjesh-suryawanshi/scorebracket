package com.tournamentos.publicportal;

import com.tournamentos.payments.PaymentService;
import com.tournamentos.shared.PublicFileAssetHelper;
import com.tournamentos.shared.PublicLinkSupport;
import com.tournamentos.shared.SimpleRateLimiter;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/public")
@Tag(name = "Public Tournament Portal", description = "PII-safe public tournament directory, draws, schedule, tokenized registration, live scores & player portal")
public class PublicTournamentController {

    private final PublicTournamentService portalService;
    private final SimpleRateLimiter rateLimiter;

    public PublicTournamentController(
            PublicTournamentService portalService,
            SimpleRateLimiter rateLimiter
    ) {
        this.portalService = portalService;
        this.rateLimiter = rateLimiter;
    }

    @GetMapping("/tournaments")
    @Operation(summary = "List published public tournaments")
    public List<PublicTournamentService.PublicTournamentSummaryDto> listPublished() {
        return portalService.listPublishedTournaments();
    }

    @GetMapping("/tournaments/{slug}")
    @Operation(summary = "Get published tournament details & open categories (404 for DRAFT/private)")
    public PublicTournamentService.PublicTournamentDetailDto getDetail(@PathVariable String slug) {
        return portalService.getPublicTournament(slug);
    }

    @GetMapping("/tournaments/{slug}/draws")
    @Operation(summary = "Get published bracket matches for public tournament")
    public List<PublicTournamentService.PublicMatchDto> getDraws(@PathVariable String slug) {
        return portalService.getPublishedDraws(slug);
    }

    @GetMapping("/tournaments/{slug}/schedule")
    @Operation(summary = "Get published court schedule for public tournament")
    public List<PublicTournamentService.PublicMatchDto> getSchedule(@PathVariable String slug) {
        return portalService.getPublishedSchedule(slug);
    }

    @GetMapping("/tournaments/{slug}/live")
    @Operation(summary = "Get live scores snapshot for public tournament")
    public List<PublicTournamentService.PublicLiveMatchDto> getLive(@PathVariable String slug) {
        return portalService.getLiveScores(slug);
    }

    @GetMapping("/tournaments/{slug}/results")
    @Operation(summary = "Get public standings & podiums")
    public List<PublicTournamentService.PublicStandingDto> getResults(@PathVariable String slug) {
        return portalService.getPublicResults(slug);
    }

    @PostMapping("/tournaments/{slug}/register")
    @Operation(summary = "Self-register player (or doubles pair) publicly with optional entry-fee payment order")
    public PublicTournamentService.PublicRegistrationResponse registerPlayer(
            @PathVariable String slug,
            @RequestBody PublicTournamentService.PublicRegistrationRequest request,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:slug:reg:" + clientIp(httpRequest), 20, Duration.ofMinutes(1));
        return portalService.registerPublicPlayer(slug, request);
    }

    @PostMapping("/tournaments/{slug}/checkout/{orderId}/confirm")
    @Operation(summary = "Verify Razorpay HMAC payment signature for public entry fee")
    public PaymentService.PaymentOrderDto confirmCheckout(
            @PathVariable String slug,
            @PathVariable UUID orderId,
            @RequestBody PaymentService.VerifyPaymentRequest request
    ) {
        return portalService.confirmPublicCheckout(slug, orderId, request);
    }

    @GetMapping("/tournaments/{slug}/checkout/{orderId}/sandbox-signature")
    @Operation(summary = "Dev/test sandbox HMAC checkout signature helper")
    public Map<String, String> sandboxSignature(
            @PathVariable String slug,
            @PathVariable UUID orderId,
            @RequestParam String gatewayPaymentId
    ) {
        return portalService.getPublicSandboxSignature(slug, orderId, gatewayPaymentId);
    }

    @GetMapping("/links/registration/{token}")
    @Operation(summary = "Resolve tokenized public registration page & form definition")
    public PublicTournamentService.TokenizedRegistrationPortalDto getTokenizedRegistration(
            @PathVariable String token,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:tok:reg:get:" + clientIp(httpRequest), 60, Duration.ofMinutes(1));
        return portalService.getTokenizedRegistrationPortal(token);
    }

    @PostMapping(value = "/links/registration/{token}/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload player photo or document for a dynamic registration field via public token")
    public PublicFileAssetHelper.UploadedAssetDto uploadTokenizedFile(
            @PathVariable String token,
            @RequestParam("file") MultipartFile file,
            @RequestParam(name = "maxFileMb", required = false) Integer maxFileMb,
            HttpServletRequest httpRequest
    ) throws IOException {
        rateLimiter.checkOrThrow("pub:tok:reg:up:" + clientIp(httpRequest), 20, Duration.ofMinutes(1));
        return portalService.uploadTokenizedRegistrationFile(
                token, maxFileMb, file.getOriginalFilename(), file.getContentType(), file.getBytes());
    }

    @PostMapping("/links/registration/{token}/submit")
    @Operation(summary = "Submit player registration through unique public link")
    public PublicTournamentService.PublicRegistrationResponse submitTokenizedRegistration(
            @PathVariable String token,
            @RequestBody PublicTournamentService.PublicRegistrationRequest request,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:tok:reg:sub:" + clientIp(httpRequest), 20, Duration.ofMinutes(1));
        return portalService.submitTokenizedRegistration(token, request);
    }

    @PostMapping("/links/registration/{token}/checkout/{orderId}/confirm")
    @Operation(summary = "Confirm payment order via tokenized registration portal")
    public PaymentService.PaymentOrderDto confirmTokenizedCheckout(
            @PathVariable String token,
            @PathVariable UUID orderId,
            @RequestBody PaymentService.VerifyPaymentRequest request
    ) {
        return portalService.confirmTokenizedCheckout(token, orderId, request);
    }

    @GetMapping(value = "/links/registration/{token}/qr.png", produces = MediaType.IMAGE_PNG_VALUE)
    @Operation(summary = "Generate PNG QR code for active public registration link")
    public ResponseEntity<byte[]> registrationLinkQr(
            @PathVariable String token,
            @RequestParam(name = "publicBaseUrl", required = false) String publicBaseUrl,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:tok:reg:qr:" + clientIp(httpRequest), 60, Duration.ofMinutes(1));
        byte[] png = portalService.generatePublicLinkQrPng(PublicLinkSupport.TYPE_REGISTRATION, token, publicBaseUrl);
        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_PNG)
                .cacheControl(CacheControl.noStore())
                .body(png);
    }

    @GetMapping("/links/live-scoring/{token}")
    @Operation(summary = "Read-only PII-free tokenized live scoring scoreboard")
    public PublicTournamentService.TokenizedLiveScoringDto getTokenizedLiveScoring(
            @PathVariable String token,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:tok:live:get:" + clientIp(httpRequest), 120, Duration.ofMinutes(1));
        return portalService.getTokenizedLiveScoring(token);
    }

    @GetMapping(value = "/links/live-scoring/{token}/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    @Operation(summary = "Real-time SSE stream for tokenized live scoreboard")
    public SseEmitter streamTokenizedLiveScoring(
            @PathVariable String token,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:tok:live:sse:" + clientIp(httpRequest), 40, Duration.ofMinutes(1));
        return portalService.streamTokenizedLiveScoring(token);
    }

    @GetMapping(value = "/links/live-scoring/{token}/qr.png", produces = MediaType.IMAGE_PNG_VALUE)
    @Operation(summary = "Generate PNG QR code for active public live-scoring link")
    public ResponseEntity<byte[]> liveScoringLinkQr(
            @PathVariable String token,
            @RequestParam(name = "publicBaseUrl", required = false) String publicBaseUrl,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:tok:live:qr:" + clientIp(httpRequest), 60, Duration.ofMinutes(1));
        byte[] png = portalService.generatePublicLinkQrPng(PublicLinkSupport.TYPE_LIVE_SCORING, token, publicBaseUrl);
        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_PNG)
                .cacheControl(CacheControl.noStore())
                .body(png);
    }

    @GetMapping("/player/portal")
    @Operation(summary = "Player self-service status, match schedule & certificate code lookup")
    public PublicTournamentService.PublicPortalLookupDto playerLookup(
            @RequestParam String registrationCode,
            @RequestParam String email
    ) {
        return portalService.lookupPlayerPortal(registrationCode, email);
    }

    private String clientIp(HttpServletRequest req) {
        String forwarded = req.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return req.getRemoteAddr() != null ? req.getRemoteAddr() : "unknown";
    }
}
