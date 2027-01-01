package com.tournamentos.publicportal;

import com.tournamentos.payments.PaymentService;
import com.tournamentos.registrations.CheckInService;
import com.tournamentos.registrations.RegistrationService;
import com.tournamentos.registrations.TournamentRegistrationRuleService;
import com.tournamentos.shared.AuthenticatedPrincipal;
import com.tournamentos.shared.PublicFileAssetHelper;
import com.tournamentos.shared.PublicLinkSupport;
import com.tournamentos.shared.SimpleRateLimiter;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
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
    private final CheckInService checkInService;
    private final SimpleRateLimiter rateLimiter;

    public PublicTournamentController(
            PublicTournamentService portalService,
            CheckInService checkInService,
            SimpleRateLimiter rateLimiter
    ) {
        this.portalService = portalService;
        this.checkInService = checkInService;
        this.rateLimiter = rateLimiter;
    }

    @GetMapping("/tournaments")
    @Operation(summary = "List and filter published public tournaments")
    public List<PublicTournamentService.PublicTournamentSummaryDto> listPublished(
            @RequestParam(name = "q", required = false) String q,
            @RequestParam(name = "city", required = false) String city,
            @RequestParam(name = "level", required = false) String level,
            @RequestParam(name = "freeOnly", defaultValue = "false") boolean freeOnly
    ) {
        return portalService.listPublishedTournaments(q, city, level, freeOnly);
    }

    @GetMapping("/rankings")
    @Operation(summary = "Public PII-safe ELO rankings leaderboard")
    public List<PublicTournamentService.PublicRankingDto> getRankings(
            @RequestParam(name = "q", required = false) String q,
            @RequestParam(name = "city", required = false) String city
    ) {
        return portalService.getPublicRankings(q, city);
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

    @GetMapping("/tournaments/{slug}/players/{playerId}/photo")
    @Operation(summary = "Fetch non-minor player portrait image for public live scoreboard")
    public ResponseEntity<byte[]> getPublicPlayerPhoto(@PathVariable String slug, @PathVariable UUID playerId) {
        PublicFileAssetHelper.LoadedFileDto loaded = portalService.loadPublicPlayerPhoto(slug, playerId);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePublic())
                .contentType(MediaType.parseMediaType(loaded.mimeType()))
                .body(loaded.bytes());
    }

    @GetMapping("/tournaments/{slug}/results")
    @Operation(summary = "Get public standings & podiums")
    public List<PublicTournamentService.PublicStandingDto> getResults(@PathVariable String slug) {
        return portalService.getPublicResults(slug);
    }

    @PostMapping(value = "/tournaments/{slug}/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload player or partner photo / document for public registration via tournament slug")
    public PublicFileAssetHelper.UploadedAssetDto uploadSlugFile(
            @PathVariable String slug,
            @RequestParam("file") MultipartFile file,
            @RequestParam(name = "maxFileMb", required = false) Integer maxFileMb,
            HttpServletRequest httpRequest
    ) throws IOException {
        rateLimiter.checkOrThrow("pub:slug:reg:up:" + clientIp(httpRequest), 20, Duration.ofMinutes(1));
        return portalService.uploadSlugRegistrationFile(
                slug, maxFileMb, file.getOriginalFilename(), file.getContentType(), file.getBytes());
    }

    @PostMapping("/tournaments/{slug}/check-eligibility")
    @Operation(summary = "PII-safe real-time player eligibility & participation limit check by configured unique ID")
    public TournamentRegistrationRuleService.EligibilityPreCheckResponse checkSlugEligibility(
            @PathVariable String slug,
            @RequestBody TournamentRegistrationRuleService.EligibilityPreCheckRequest request,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:slug:chk:" + clientIp(httpRequest), 60, Duration.ofMinutes(1));
        return portalService.checkSlugRegistrationEligibility(slug, request);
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

    @PostMapping("/tournaments/{slug}/register-multi")
    @Operation(summary = "Self-register player across multiple selected categories with per-category partner entries")
    public PublicTournamentService.MultiCategoryRegistrationResponse registerMultiCategoryPlayer(
            @PathVariable String slug,
            @RequestBody PublicTournamentService.MultiCategoryPublicRegistrationRequest request,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:slug:regm:" + clientIp(httpRequest), 20, Duration.ofMinutes(1));
        return portalService.registerMultiCategoryPublicPlayer(slug, request);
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

    @PostMapping("/links/registration/{token}/check-eligibility")
    @Operation(summary = "PII-safe real-time player eligibility & participation limit check for tokenized registration link")
    public TournamentRegistrationRuleService.EligibilityPreCheckResponse checkTokenizedEligibility(
            @PathVariable String token,
            @RequestBody TournamentRegistrationRuleService.EligibilityPreCheckRequest request,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:tok:chk:" + clientIp(httpRequest), 60, Duration.ofMinutes(1));
        return portalService.checkTokenizedRegistrationEligibility(token, request);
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

    @PostMapping("/links/registration/{token}/submit-multi")
    @Operation(summary = "Submit multi-category registration through unique public link")
    public PublicTournamentService.MultiCategoryRegistrationResponse submitTokenizedMultiRegistration(
            @PathVariable String token,
            @RequestBody PublicTournamentService.MultiCategoryPublicRegistrationRequest request,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:tok:regm:sub:" + clientIp(httpRequest), 20, Duration.ofMinutes(1));
        return portalService.submitTokenizedMultiCategoryRegistration(token, request);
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

    @GetMapping(value = "/player/pass-qr.png", produces = MediaType.IMAGE_PNG_VALUE)
    @Operation(summary = "Generate scannable venue check-in QR pass PNG for a verified registration")
    public ResponseEntity<byte[]> playerPassQr(
            @RequestParam String registrationCode,
            @RequestParam String email,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:pass:qr:" + clientIp(httpRequest), 60, Duration.ofMinutes(1));
        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_PNG)
                .cacheControl(CacheControl.noStore())
                .body(portalService.generatePlayerPassQrPng(registrationCode, email));
    }

    @GetMapping(value = "/links/registration/{token}/pass-qr.png", produces = MediaType.IMAGE_PNG_VALUE)
    @Operation(summary = "Generate scannable venue check-in QR pass PNG right after tokenized registration")
    public ResponseEntity<byte[]> tokenizedPassQr(
            @PathVariable String token,
            @RequestParam String code,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:tok:pass:qr:" + clientIp(httpRequest), 60, Duration.ofMinutes(1));
        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_PNG)
                .cacheControl(CacheControl.noStore())
                .body(portalService.generateTokenizedPassQrPng(token, code));
    }

    @PostMapping("/player/withdraw")
    @Operation(summary = "Player self-service withdrawal request with code and email verification")
    public RegistrationService.WithdrawalRequestDto playerWithdraw(
            @RequestBody Map<String, String> body,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:withdraw:" + clientIp(httpRequest), 20, Duration.ofMinutes(1));
        return portalService.requestPublicWithdrawal(
                body != null ? body.get("registrationCode") : null,
                body != null ? body.get("email") : null,
                body != null ? body.get("reason") : null
        );
    }

    @PostMapping("/player/auth/request-otp")
    @Operation(summary = "Send 6-digit passwordless OTP to a player's registered email for Player Hub access")
    public PublicTournamentService.PlayerOtpRequestResponse requestPlayerOtp(
            @RequestBody PublicTournamentService.PlayerOtpRequestDto body,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:player:otp:req:" + clientIp(httpRequest), 15, Duration.ofMinutes(5));
        return portalService.requestPlayerPortalOtp(body != null ? body.email() : null);
    }

    @PostMapping("/player/auth/verify-otp")
    @Operation(summary = "Verify 6-digit email OTP and issue short-lived Player Hub session token")
    public PublicTournamentService.PlayerOtpVerifyResponse verifyPlayerOtp(
            @RequestBody PublicTournamentService.PlayerOtpVerifyDto body,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:player:otp:ver:" + clientIp(httpRequest), 20, Duration.ofMinutes(5));
        return portalService.verifyPlayerPortalOtp(
                body != null ? body.email() : null,
                body != null ? body.otp() : null
        );
    }

    @GetMapping("/player/hub")
    @Operation(summary = "Load authenticated player's profile, editable registrations, match history & certificates")
    public PublicTournamentService.PlayerHubResponse getPlayerHub(
            @RequestHeader(name = "X-Player-Portal-Token", required = false) String portalToken
    ) {
        return portalService.loadPlayerHub(portalToken);
    }

    @PostMapping(value = "/player/hub/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload replacement registration file/photo from Player Hub before edit deadline")
    public PublicFileAssetHelper.UploadedAssetDto uploadPlayerHubFile(
            @RequestHeader(name = "X-Player-Portal-Token", required = false) String portalToken,
            @RequestParam UUID tournamentId,
            @RequestParam(required = false) Integer maxFileMb,
            @RequestParam("file") MultipartFile file,
            HttpServletRequest httpRequest
    ) throws IOException {
        rateLimiter.checkOrThrow("pub:player:upload:" + clientIp(httpRequest), 20, Duration.ofMinutes(1));
        return portalService.uploadPlayerHubFile(
                portalToken, tournamentId, maxFileMb,
                file.getOriginalFilename(), file.getContentType(), file.getBytes()
        );
    }

    @PutMapping("/player/registrations/{registrationId}")
    @Operation(summary = "Self-edit player & partner registration details until admin-configured deadline")
    public PublicTournamentService.PlayerHubRegistrationDto updatePlayerRegistration(
            @RequestHeader(name = "X-Player-Portal-Token", required = false) String portalToken,
            @PathVariable UUID registrationId,
            @RequestBody PublicTournamentService.PlayerSelfEditRequest request,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:player:edit:" + clientIp(httpRequest), 30, Duration.ofMinutes(1));
        return portalService.updatePlayerRegistrationViaPortal(portalToken, registrationId, request);
    }

    @GetMapping("/check-in/{token}")
    @Operation(summary = "Resolve public QR check-in session context (PII-safe)")
    public CheckInService.PublicCheckInContextDto getPublicCheckInContext(
            @PathVariable String token,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:chk:get:" + clientIp(httpRequest), 90, Duration.ofMinutes(1));
        return checkInService.resolvePublicSession(token, true);
    }

    @PostMapping("/check-in/{token}/otp/request")
    @Operation(summary = "Request short-lived OTP for player QR self check-in")
    public CheckInService.RequestOtpResponse requestCheckInOtp(
            @PathVariable String token,
            @RequestBody CheckInService.RequestOtpRequest request,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:chk:otp:" + clientIp(httpRequest), 10, Duration.ofMinutes(1));
        return checkInService.requestSelfCheckInOtp(token, request);
    }

    @PostMapping("/check-in/{token}/verify")
    @Operation(summary = "Verify player identity and mark attendance from QR check-in page")
    public CheckInService.VerifySelfCheckInResponse verifySelfCheckIn(
            @PathVariable String token,
            @RequestBody CheckInService.VerifySelfCheckInRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            HttpServletRequest httpRequest
    ) {
        rateLimiter.checkOrThrow("pub:chk:verify:" + clientIp(httpRequest), 25, Duration.ofMinutes(1));
        return checkInService.verifyAndCheckIn(token, request, principal);
    }

    private String clientIp(HttpServletRequest req) {
        String forwarded = req.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return req.getRemoteAddr() != null ? req.getRemoteAddr() : "unknown";
    }
}
