package com.tournamentos.payments;

import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/payments")
@Tag(name = "Payments", description = "Entry fee checkout, domain-isolated ledger, refunds, and CSV reconciliation")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @GetMapping
    @Operation(summary = "Get payments dashboard summary, transactions, refunds, and domain-isolated ledger")
    public PaymentService.PaymentsDashboardDto getDashboard(
            @PathVariable UUID orgId,
            @RequestParam(name = "domain", required = false) String domain,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "finance.manage");
        return paymentService.getDashboard(orgId, domain);
    }

    @GetMapping("/orders/{orderId}")
    @Operation(summary = "Get payment order details")
    public PaymentService.PaymentOrderDto getOrder(
            @PathVariable UUID orgId,
            @PathVariable UUID orderId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return paymentService.getOrder(orgId, orderId);
    }

    @PostMapping("/entry-fee-orders")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create entry-fee payment order from category price in DB")
    public PaymentService.PaymentOrderDto createEntryFeeOrder(
            @PathVariable UUID orgId,
            @Valid @RequestBody PaymentService.CreateEntryFeeOrderRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "registration.manage");
        return paymentService.createEntryFeeOrder(orgId, principal.userId(), request);
    }

    @PostMapping("/subscription-orders")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create isolated subscription ledger payment order")
    public PaymentService.PaymentOrderDto createSubscriptionOrder(
            @PathVariable UUID orgId,
            @Valid @RequestBody PaymentService.CreateSubscriptionOrderRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "org.billing.manage");
        return paymentService.createSubscriptionOrder(orgId, principal.userId(), request);
    }

    @PostMapping("/orders/{orderId}/verify")
    @Operation(summary = "Verify gateway HMAC checkout signature server-side and capture order")
    public PaymentService.PaymentOrderDto verifyCheckout(
            @PathVariable UUID orgId,
            @PathVariable UUID orderId,
            @Valid @RequestBody PaymentService.VerifyPaymentRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return paymentService.verifyCheckout(orgId, orderId, principal.userId(), request);
    }

    @PostMapping("/orders/{orderId}/dev-sign")
    @Operation(summary = "Generate dev/test sandbox checkout signature")
    public Map<String, String> signCheckoutDev(
            @PathVariable UUID orgId,
            @PathVariable UUID orderId,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        String gwPayId = body != null && body.get("gatewayPaymentId") != null
                ? body.get("gatewayPaymentId")
                : "pay_dev_" + UUID.randomUUID().toString().substring(0, 10);
        return paymentService.generateDevCheckoutSignature(orgId, orderId, gwPayId);
    }

    @PostMapping("/orders/{orderId}/refund")
    @Operation(summary = "Issue refund capped at settled payment amount")
    public PaymentService.RefundDto issueRefund(
            @PathVariable UUID orgId,
            @PathVariable UUID orderId,
            @Valid @RequestBody PaymentService.IssueRefundRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "finance.manage");
        return paymentService.issueRefund(orgId, orderId, principal.userId(), request);
    }

    @GetMapping(value = "/export.csv", produces = "text/csv")
    @Operation(summary = "Export formula-safe payments ledger CSV")
    public ResponseEntity<String> exportCsv(
            @PathVariable UUID orgId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "finance.manage");
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"payments-ledger.csv\"")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(paymentService.exportSafeCsv(orgId));
    }

    private void requireTenantMembership(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied for organization.");
        }
    }

    private void requirePermission(AuthenticatedPrincipal principal, UUID orgId, String permission) {
        requireTenantMembership(principal, orgId);
        if (!principal.hasPermission(permission)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing permission: " + permission);
        }
    }
}
