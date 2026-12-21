package com.tournamentos.publicportal;

import com.tournamentos.payments.PaymentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/public")
@Tag(name = "Public Tournament Portal", description = "PII-safe public tournament directory, draws, schedule, live scores, self-registration & player portal")
public class PublicTournamentController {

    private final PublicTournamentService portalService;

    public PublicTournamentController(PublicTournamentService portalService) {
        this.portalService = portalService;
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
            @RequestBody PublicTournamentService.PublicRegistrationRequest request
    ) {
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

    @GetMapping("/player/portal")
    @Operation(summary = "Player self-service status, match schedule & certificate code lookup")
    public PublicTournamentService.PublicPortalLookupDto playerLookup(
            @RequestParam String registrationCode,
            @RequestParam String email
    ) {
        return portalService.lookupPlayerPortal(registrationCode, email);
    }
}
